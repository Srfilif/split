const { PermissionFlagsBits } = require('discord.js');
const db = require('../database');
const Logger = require('../utils/logger');

// ═══════════════════════════════════════════
// LÓGICA PURA DE DETECCIÓN (testeable sin Discord)
// ═══════════════════════════════════════════

// Lógica pura de detección: vive en @split/core (testeable sin Discord).
const {
    countEmojis,
    countMentions,
    detectInvite,
    detectLink,
    detectWord,
    isUrl,
    normalizeText,
} = require('@split/core');


// ═══════════════════════════════════════════
// SERVICIO
// ═══════════════════════════════════════════

// Ventana deslizante anti-spam en memoria: guildId:userId → [{t, content}]
const spamBuffers = new Map();

// Limpieza periódica del buffer de spam (cada 5 min, no bloquea el cierre)
setInterval(() => {
    const now = Date.now();
    for (const [key, arr] of spamBuffers) {
        const fresh = arr.filter(m => now - m.t < 60 * 1000);
        if (fresh.length === 0) spamBuffers.delete(key);
        else spamBuffers.set(key, fresh);
    }
}, 5 * 60 * 1000).unref();

class AutoModService {
    constructor() {
        this.client = null;
    }

    /**
     * Inicializa el servicio con el cliente de Discord (llamar desde ready).
     * @param {import('discord.js').Client} client
     */
    init(client) {
        this.client = client;
    }

    get prisma() {
        const p = db.getPrisma?.();
        if (!p) throw new Error('[AutoModService] Prisma no inicializado');
        return p;
    }

    // ─────────────────────────────────────────
    // SETTINGS
    // ─────────────────────────────────────────

    _defaults() {
        return {
            whitelistInvites: '[]',
            whitelistLinks: '[]',
            bannedWords: '[]',
            exemptRoles: '[]',
            exemptChannels: '[]',
        };
    }

    async getSettings(guildId) {
        return this.prisma.autoModSettings.upsert({
            where: { guildId },
            update: {},
            create: { guildId, ...this._defaults() },
        });
    }

    async updateSettings(guildId, data) {
        await this.getSettings(guildId);
        return this.prisma.autoModSettings.update({
            where: { guildId },
            data,
        });
    }

    _parse(json) {
        try {
            const arr = JSON.parse(json ?? '[]');
            return Array.isArray(arr) ? arr : [];
        } catch {
            return [];
        }
    }

    // ─────────────────────────────────────────
    // MOTOR PRINCIPAL
    // ─────────────────────────────────────────

    /**
     * Analiza un mensaje y aplica la acción configurada si viola una regla.
     * @param {import('discord.js').Message} message
     * @returns {Promise<{action: string|null, module: string|null}>}
     */
    async handleMessage(message) {
        if (!message.guild || message.author.bot) return { action: null, module: null };

        let settings;
        try {
            settings = await this.getSettings(message.guildId);
        } catch (err) {
            Logger.error(`[AutoMod] No se pudo cargar settings: ${err.message}`);
            return { action: null, module: null };
        }

        if (!settings.enabled) return { action: null, module: null };

        // Excepciones: canales
        const exemptChannels = this._parse(settings.exemptChannels);
        if (exemptChannels.includes(message.channelId)) return { action: null, module: null };

        // Excepciones: roles y permisos de staff
        const member = message.member;
        if (member) {
            const exemptRoles = this._parse(settings.exemptRoles);
            if (member.roles.cache.some(r => exemptRoles.includes(r.id))) return { action: null, module: null };
            if (member.permissions.has(PermissionFlagsBits.ManageMessages)) return { action: null, module: null };
        }

        const content = message.content ?? '';
        const whitelistInvites = this._parse(settings.whitelistInvites);
        const whitelistLinks = this._parse(settings.whitelistLinks);
        const bannedWords = this._parse(settings.bannedWords);

        // Whitelist de palabras (tabla aparte)
        let whitelistWords = [];
        try {
            const rows = await this.prisma.autoModWhitelistWord.findMany({
                where: { guildId: message.guildId },
            });
            whitelistWords = rows.map(r => r.word);
        } catch (err) {
            Logger.warn(`[AutoMod] Error cargando whitelist de palabras: ${err.message}`);
        }

        // ── Detecciones (orden de prioridad) ──
        let violation = null;

        if (settings.antiInvite) {
            const invite = detectInvite(content, whitelistInvites);
            // _isInviteWhitelisted es async (resuelve el guild vía API): sin await
            // la promesa siempre es truthy y el anti-invite nunca disparaba.
            if (invite && !(await this._isInviteWhitelisted(invite.code, whitelistInvites))) {
                violation = { module: 'INVITE', detail: `invite discord.gg/${invite.code}` };
            }
        }

        if (!violation && settings.antiLinks) {
            const link = detectLink(content, whitelistLinks);
            if (link) violation = { module: 'LINKS', detail: link.hostname };
        }

        if (!violation && settings.antiWords) {
            const word = detectWord(content, bannedWords, whitelistWords);
            if (word) violation = { module: 'WORDS', detail: word };
        }

        if (!violation && settings.antiMention) {
            if (countMentions(content) > settings.maxMentions) {
                violation = { module: 'MENTION', detail: `${countMentions(content)} menciones` };
            }
        }

        if (!violation && settings.antiMassEmoji) {
            if (countEmojis(content) > settings.maxEmojis) {
                violation = { module: 'EMOJI', detail: `${countEmojis(content)} emojis` };
            }
        }

        if (!violation && settings.antiSpam) {
            if (this._isSpamming(message, settings)) {
                violation = { module: 'SPAM', detail: `${settings.spamMessages} msgs/${settings.spamWindowSec}s` };
            }
        }

        if (!violation) return { action: null, module: null };

        // ── Acción ──
        const action = await this._applyAction(message, settings, violation);
        return { action, module: violation.module };
    }

    /**
     * Comprueba si el código de invite pertenece a un guild whitelisteado.
     * Resuelve el guild del código usando la API (con cache por código).
     * @private
     */
    async _isInviteWhitelisted(code, whitelistGuildIds) {
        if (whitelistGuildIds.length === 0) return false;

        // Cache en memoria del código → guildId
        this._inviteCache = this._inviteCache ?? new Map();
        let guildId = this._inviteCache.get(code);

        if (!guildId) {
            try {
                const invite = await this.client?.fetchInvite?.(code);
                guildId = invite?.guild?.id ?? null;
                if (guildId) this._inviteCache.set(code, guildId);
            } catch {
                return false; // invite inválida o no resoluble → se borra
            }
        }
        return whitelistGuildIds.includes(guildId);
    }

    /**
     * Detección de spam con ventana deslizante en memoria.
     * @private
     */
    _isSpamming(message, settings) {
        const key = `${message.guildId}:${message.author.id}`;
        const now = Date.now();
        const windowMs = settings.spamWindowSec * 1000;

        const arr = (spamBuffers.get(key) ?? []).filter(m => now - m.t < windowMs);
        arr.push({ t: now, id: message.id });
        spamBuffers.set(key, arr);

        return arr.length > settings.spamMessages;
    }

    /**
     * Aplica la acción configurada: delete (+ timeout/kick/ban), strike y log.
     * @private
     */
    async _applyAction(message, settings, violation) {
        const action = settings.action ?? 'DELETE';

        // 1. Borrar el mensaje (siempre)
        await message.delete().catch(() => {});

        // 2. Acción adicional sobre el miembro
        const member = message.member;
        try {
            if (action === 'TIMEOUT' && member?.moderatable) {
                await member.timeout(settings.timeoutSeconds * 1000, `AutoMod: ${violation.module}`);
            } else if (action === 'KICK' && member?.kickable) {
                await member.kick(`AutoMod: ${violation.module} — ${violation.detail}`);
            } else if (action === 'BAN' && member?.bannable) {
                await member.ban({ reason: `AutoMod: ${violation.module} — ${violation.detail}` });
            }
        } catch (err) {
            Logger.warn(`[AutoMod] No se pudo aplicar ${action}: ${err.message}`);
        }

        // 3. DM al usuario (mejor esfuerzo)
        if (member && action !== 'DELETE') {
            await member.send({
                embeds: [{
                    title: `⚠️ Auto-moderación — ${message.guild.name}`,
                    description: `Tu mensaje fue eliminado por: **${violation.module}**\nAcción aplicada: **${action}**`,
                    color: 0xE74C3C,
                }],
            }).catch(() => {});
        }

        // 4. Strike (registro en DB)
        try {
            await this.prisma.autoModStrike.create({
                data: {
                    guildId: message.guildId,
                    userId: message.author.id,
                    module: violation.module,
                    action,
                    content: violation.detail?.slice(0, 200) ?? null,
                    messageId: message.id,
                    channelId: message.channelId,
                },
            });
        } catch (err) {
            Logger.warn(`[AutoMod] No se pudo registrar el strike: ${err.message}`);
        }

        // 5. Log al canal configurado
        this._sendLog(message, settings, violation, action).catch(() => {});

        Logger.info(`[AutoMod] ${violation.module} — ${message.author.tag} en ${message.guild.name} → ${action}`);
        return action;
    }

    /**
     * Envía el log de la violación al canal configurado.
     * @private
     */
    async _sendLog(message, settings, violation, action) {
        if (!settings.logChannelId) return;
        const channel = message.guild.channels.cache.get(settings.logChannelId);
        if (!channel) return;

        const MODULE_EMOJI = {
            INVITE: '📨', LINKS: '🔗', WORDS: '🤬',
            SPAM: '⚡', MENTION: '📣', EMOJI: '😀',
        };

        const embed = {
            title: `${MODULE_EMOJI[violation.module] ?? '🛡️'} AutoMod — ${violation.module}`,
            color: 0xE74C3C,
            fields: [
                { name: '👤 Usuario', value: `<@${message.author.id}> (\`${message.author.id}\`)`, inline: true },
                { name: '📺 Canal', value: `<#${message.channelId}>`, inline: true },
                { name: '⚡ Acción', value: action, inline: true },
            ],
            timestamp: new Date().toISOString(),
        };
        if (violation.detail) {
            embed.fields.push({ name: '🔍 Detalle', value: violation.detail.slice(0, 1024) });
        }

        await channel.send({ embeds: [embed] }).catch(() => {});
    }

    // ─────────────────────────────────────────
    // CONSULTAS / ADMIN
    // ─────────────────────────────────────────

    async getStrikes(guildId, { userId = null, limit = 20, skip = 0 } = {}) {
        const where = { guildId, ...(userId ? { userId } : {}) };
        const [strikes, total] = await Promise.all([
            this.prisma.autoModStrike.findMany({ where, orderBy: { createdAt: 'desc' }, take: limit, skip }),
            this.prisma.autoModStrike.count({ where }),
        ]);
        return { strikes, total };
    }

    async clearStrikes(guildId, userId) {
        return this.prisma.autoModStrike.deleteMany({ where: { guildId, userId } });
    }
}

module.exports = new AutoModService();

// Exportaciones nombradas para tests
module.exports.detectInvite = detectInvite;
module.exports.detectLink = detectLink;
module.exports.detectWord = detectWord;
module.exports.countMentions = countMentions;
module.exports.countEmojis = countEmojis;
module.exports.normalizeText = normalizeText;
module.exports.isUrl = isUrl;