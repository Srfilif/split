import type { GuildMember } from 'discord.js';
/**
 * Fachada de niveles: conserva la API legacy delegando en @split/core.
 * El I/O de Discord (roles, anuncios, voz) queda aquí.
 */
import { EmbedBuilder } from 'discord.js';
import {
    computeRoleChanges,
    createLevelsModule,
    levelFromTotalXp,
    passesList,
    totalXpForLevel,
    xpForLevel,
} from '@split/core';
import db from '../database/index.js';
import Logger from '../utils/logger.js';
import _placeholders from '../utils/placeholders.js';
import { applyTemplate } from '../utils/messageTemplate.js';
const { processPlaceholders } = _placeholders;

let mod: any = null;

function ctx() {
    if (!mod) mod = createLevelsModule({ prisma: db.getPrisma() });
    return mod;
}

const DEFAULT_ANNOUNCEMENT = '{user.mention} alcanzó el **nivel {level}** 🎉';
const VOICE_TICK_MS = 60_000;

class LevelService {
    private voiceTimer: ReturnType<typeof setInterval> | null = null;

    // ── Curva de XP ──────────────────────────────

    xpForLevel(level) {
        return xpForLevel(level);
    }

    totalXpForLevel(level) {
        return totalXpForLevel(level);
    }

    levelFromTotalXp(totalXp) {
        return levelFromTotalXp(totalXp);
    }

    xpForNextLevel(level) {
        return xpForLevel(level + 1);
    }

    // ── Otorgar XP ───────────────────────────────

    async handleMessage(message) {
        try {
            const result = await ctx().awardXp.execute({
                guildId: message.guild.id,
                userId: message.author.id,
                channelId: message.channelId,
                memberRoleIds: message.member ? [...message.member.roles.cache.keys()] : null,
                isBot: message.author.bot,
            });
            if (!result.awarded || !result.leveledUp) return result;
            return await this._onLevelUp(message.member, result, message.channel);
        } catch (err) {
            Logger.error(`[LevelService] handleMessage: ${err.message}`);
            return { awarded: false, leveledUp: false };
        }
    }

    /** Recompensas + anuncio tras subir de nivel (mensaje o voz). */
    async _onLevelUp(member, result, fallbackChannel) {
        if (!member) return { awarded: true, leveledUp: true, newLevel: result.newLevel, reward: null };
        const reward = await this._applyRoles(member, result.newLevel, result.grantRoleIds, result.removeRoleIds);
        await this._announceLevelUp(member, result, fallbackChannel);
        Logger.info(`[LevelService] ${member.user.tag} subió a nivel ${result.newLevel} en ${member.guild.name}`);
        return { awarded: true, leveledUp: true, newLevel: result.newLevel, reward };
    }

    async _applyRoles(member, newLevel, addIds: string[], removeIds: string[] = []) {
        const granted: { roleId: string; roleName: string }[] = [];
        for (const roleId of addIds) {
            try {
                const role = member.guild.roles.cache.get(roleId);
                if (!role || member.roles.cache.has(roleId)) continue;
                await member.roles.add(role, `Recompensa por alcanzar nivel ${newLevel}`);
                granted.push({ roleId, roleName: role.name });
            } catch (err) {
                Logger.warn(`[LevelService] No se pudo otorgar el rol ${roleId} (nivel ${newLevel}): ${err.message}`);
            }
        }
        for (const roleId of removeIds) {
            try {
                const role = member.guild.roles.cache.get(roleId);
                if (!role || !member.roles.cache.has(roleId)) continue;
                await member.roles.remove(role, `Recompensa reemplazada o nivel perdido (nivel ${newLevel})`);
            } catch (err) {
                Logger.warn(`[LevelService] No se pudo quitar el rol ${roleId}: ${err.message}`);
            }
        }
        const last = granted[granted.length - 1];
        return last ? { level: newLevel, roleId: last.roleId, roleName: last.roleName, granted } : null;
    }

    /** Recalcula los roles de recompensa de un miembro para su nivel actual (tras givexp o cambios admin). */
    async syncMemberRoles(member, level: number) {
        const settings = await ctx().settings.getSettings(member.guild.id);
        const rewards = await ctx().settings.listRewards(member.guild.id);
        const changes = computeRoleChanges(rewards, level, settings.rewardMode, settings.removeOnLevelDown);
        return this._applyRoles(member, level, changes.add, changes.remove);
    }

    async _announceLevelUp(member, result, fallbackChannel) {
        try {
            const settings = await ctx().settings.getSettings(member.guild.id);
            if (result.announceMode === 'DISABLED') return;

            const channelId = result.announceChannelId;
            const xp = (await ctx().users.getOrCreate(member.guild.id, member.id)).xp;
            const resolve = (text: string) =>
                processPlaceholders(text, member, { channelId })
                    .replace(/\{level\}/g, String(result.newLevel))
                    .replace(/\{xp\}/g, xp.toLocaleString('es-ES'));

            const text = resolve(settings.announceMessage ?? DEFAULT_ANNOUNCEMENT);
            const classic = settings.announceEmbedEnabled
                ? { embeds: [new EmbedBuilder().setDescription(text).setColor(0x34d399)] }
                : { content: text };
            const payload = applyTemplate(classic, settings.announceTemplate, resolve);

            if (result.announceMode === 'DM') {
                await member.send(payload).catch(() => undefined);
                return;
            }
            const channel =
                member.guild.channels.cache.get(channelId) ??
                (fallbackChannel?.isTextBased?.() ? fallbackChannel : null);
            if (channel) await channel.send(payload);
        } catch (err) {
            Logger.warn(`[LevelService] No se pudo anunciar el nivel: ${err.message}`);
        }
    }

    // ── XP de voz ────────────────────────────────

    /** Arranca el reparto de XP de voz (una vez por minuto). */
    startVoiceXp(client) {
        if (this.voiceTimer) return;
        this.voiceTimer = setInterval(() => {
            for (const guild of client.guilds.cache.values()) {
                void this._awardVoice(guild).catch((err) =>
                    Logger.warn(`[LevelService] voz ${guild.id}: ${err.message}`),
                );
            }
        }, VOICE_TICK_MS);
        this.voiceTimer.unref();
    }

    stopVoiceXp() {
        if (this.voiceTimer) clearInterval(this.voiceTimer);
        this.voiceTimer = null;
    }

    /** Miembros que ganan XP de voz: no bots, sin ensordecer, fuera del canal AFK y acompañados. */
    _eligibleVoiceMembers(guild) {
        const eligible: Array<{ member: GuildMember; channelId: string }> = [];
        for (const channel of guild.channels.cache.values()) {
            if (!channel.isVoiceBased?.() || channel.id === guild.afkChannelId) continue;
            const humans = channel.members.filter((m) => !m.user.bot);
            if (humans.size < 2) continue;
            for (const member of humans.values()) {
                if (member.voice.deaf || member.voice.selfDeaf) continue;
                eligible.push({ member, channelId: channel.id });
            }
        }
        return eligible;
    }

    async _awardVoice(guild) {
        const eligible = this._eligibleVoiceMembers(guild);
        if (eligible.length === 0) return;
        const settings = await ctx().settings.getSettings(guild.id);
        if (!settings.enabled || !settings.voiceXpEnabled) return;
        const amount = Math.max(1, Math.round(settings.voiceXpPerMinute * settings.xpRate));

        for (const { member, channelId } of eligible) {
            const roleIds = [...member.roles.cache.keys()];
            if (!passesList([channelId], settings.noXpChannels, settings.noXpChannelsMode)) continue;
            if (!passesList(roleIds, settings.noXpRoles, settings.noXpRolesMode)) continue;
            const result = await ctx().awardXp.grant({ guildId: guild.id, userId: member.id, channelId }, amount);
            if (result.awarded && result.leveledUp) await this._onLevelUp(member, result, null);
        }
    }

    // ── Salida de miembros ───────────────────────

    async handleMemberLeave(member) {
        try {
            const settings = await ctx().settings.getSettings(member.guild.id);
            if (settings.resetOnLeave)
                await ctx().resetProgress.execute({ guildId: member.guild.id, userId: member.id });
        } catch (err) {
            Logger.warn(`[LevelService] reinicio al salir: ${err.message}`);
        }
    }

    // ── Consultas ────────────────────────────────

    async getRankData(guildId, userId) {
        return ctx().finder.getRankData(guildId, userId);
    }

    async getLeaderboard(guildId, page = 1, pageSize = 10) {
        return ctx().finder.getLeaderboard(guildId, page, pageSize);
    }

    // ── Admin ────────────────────────────────────

    async addXp(guildId, userId, amount) {
        return ctx().grantXp.execute({ guildId, userId, amount });
    }

    async resetUser(guildId, userId) {
        await ctx().resetProgress.execute({ guildId, userId });
        Logger.info(`[LevelService] Nivel reiniciado para ${userId} en ${guildId}`);
    }

    /** Sustituye todos los niveles del servidor (importación). */
    async importAll(guildId, players) {
        return ctx().users.replaceAll(guildId, players);
    }

    async getSettings(guildId) {
        return ctx().settings.getSettings(guildId);
    }

    async updateSettings(guildId, data) {
        return ctx().settings.updateSettings(guildId, data);
    }

    // ── Recompensas ──────────────────────────────

    async listRewards(guildId) {
        return ctx().settings.listRewards(guildId);
    }

    async addReward(guildId, level, roleId) {
        return ctx().settings.upsertReward(guildId, level, roleId);
    }

    async removeReward(guildId, level) {
        return ctx().settings.deleteReward(guildId, level);
    }
}

export default new LevelService();
