/**
 * Fachada del logger: conserva la API legacy delegando decisiones y
 * construcción de payloads en @split/core. El I/O de Discord queda aquí.
 */
import { EmbedBuilder, PermissionFlagsBits, type ColorResolvable } from 'discord.js';
import {
    DispatchLogUseCase,
    VALID_EVENTS,
    buildLogPayload,
    categoryColorForEvent,
    renderPlainLog,
    setupCategoryForEvent,
} from '@split/core';
import { PrismaLoggerSettingsStore } from '@split/core';
import db from '../database/index.js';
import Logger from '../utils/logger.js';
import EmbedUtils from '../utils/embeds.js';

const CATEGORY_NAMES = {
    messages: '💬 Mensajes',
    members: '👥 Miembros',
    voice: '🔊 Voz',
    roles: '🛡️ Roles',
    channels: '📢 Canales',
    moderation: '🤖 Moderación',
    server: '🏠 Servidor',
};

let store: PrismaLoggerSettingsStore | null = null;

function settings() {
    if (!store) store = new PrismaLoggerSettingsStore(db.getPrisma());
    return store;
}

function dispatcher() {
    return new DispatchLogUseCase(settings());
}

class LoggerService {
    // ─────────────────────────────────────────
    // COMANDOS
    // ─────────────────────────────────────────

    /**
     * /logger enable — activa el sistema.
     */
    async enable(interaction) {
        await settings().setEnabled(interaction.guildId, true);
        return interaction.reply({
            embeds: [
                EmbedUtils.createSuccessEmbed(
                    'Sistema activado',
                    'El logger registrará eventos según la configuración. Usa `/logger set` para asignar eventos a canales.',
                ),
            ],
            flags: 64,
        });
    }

    /**
     * /logger disable — desactiva el sistema (conserva la config).
     */
    async disable(interaction) {
        await settings().setEnabled(interaction.guildId, false);
        return interaction.reply({
            embeds: [
                EmbedUtils.createWarningEmbed(
                    'Sistema desactivado',
                    'Se pausó el registro. Tu configuración se conserva.',
                ),
            ],
            flags: 64,
        });
    }

    /**
     * /logger reset — borra TODA la configuración.
     */
    async resetAll(interaction) {
        await settings().resetAll(interaction.guildId);
        return interaction.reply({
            embeds: [
                EmbedUtils.createWarningEmbed(
                    'Configuración eliminada',
                    'Se borraron los ajustes y todas las asignaciones evento → canal.',
                ),
            ],
            flags: 64,
        });
    }

    /**
     * /logger set evento:<...> canal:<...> — asigna un evento a un canal.
     * Opciones extra: embed (bool), color (hex).
     */
    async setConfig(interaction) {
        const event = interaction.options.getString('evento', true);
        const channel = interaction.options.getChannel('canal', true);
        const useEmbed = interaction.options.getBoolean('embed') ?? true;
        const color = interaction.options.getString('color');

        if (!channel.isTextBased?.() || channel.isThread?.()) {
            return interaction.reply({
                embeds: [
                    EmbedUtils.createErrorEmbed('Canal inválido', 'Debe ser un canal de texto (no hilos ni voz).'),
                ],
                flags: 64,
            });
        }

        if (color && !/^#[0-9A-Fa-f]{6}$/.test(color)) {
            return interaction.reply({
                embeds: [
                    EmbedUtils.createErrorEmbed('Color inválido', 'Usa formato hexadecimal, por ejemplo `#F87171`.'),
                ],
                flags: 64,
            });
        }

        if (!(await this._canSend(channel))) {
            return interaction.reply({
                embeds: [
                    EmbedUtils.createErrorEmbed(
                        'Sin permisos',
                        `No tengo permiso para ver/enviar mensajes en ${channel}.`,
                    ),
                ],
                flags: 64,
            });
        }

        await settings().upsertConfig(interaction.guildId, event, {
            channelId: channel.id,
            enabled: true,
            useEmbed,
            color: color ?? '#7C5CFF',
        });

        return interaction.reply({
            embeds: [
                EmbedUtils.createSuccessEmbed(
                    'Evento configurado',
                    `**${event}** → ${channel} (${useEmbed ? 'embed' : 'texto plano'})`,
                ),
            ],
            flags: 64,
        });
    }

    /**
     * /logger toggle evento:<...> activado:<bool> — pausa/reanuda un evento.
     */
    async toggleEvent(interaction) {
        const event = interaction.options.getString('evento', true);
        const enabled = interaction.options.getBoolean('activado', true);

        await settings().toggleEvent(interaction.guildId, event, enabled);

        return interaction.reply({
            embeds: [
                EmbedUtils.createSuccessEmbed(
                    enabled ? 'Evento activado' : 'Evento pausado',
                    `**${event}** ${enabled ? 'volverá a registrarse' : 'ya no se registrará (se conserva su canal)'}.`,
                ),
            ],
            flags: 64,
        });
    }

    /**
     * /logger remove evento:<...> — elimina la asignación de un evento.
     */
    async removeConfig(interaction) {
        const event = interaction.options.getString('evento', true);
        await settings().deleteConfig(interaction.guildId, event);

        return interaction.reply({
            embeds: [
                EmbedUtils.createSuccessEmbed('Configuración eliminada', `El evento **${event}** ya no se registrará.`),
            ],
            flags: 64,
        });
    }

    /**
     * /logger view — muestra la configuración actual agrupada.
     */
    async viewConfig(interaction) {
        const cfg = await settings().findSettings(interaction.guildId);

        if (!cfg) {
            return interaction.reply({
                embeds: [
                    EmbedUtils.createWarningEmbed(
                        'Sin configurar',
                        'Este servidor aún no tiene logger. Usa `/logger setup` para empezar.',
                    ),
                ],
                flags: 64,
            });
        }

        const configs = await settings().listConfigs(interaction.guildId);

        // Agrupar por categoría usando el orden de inserción
        const groups: Record<string, typeof configs> = {};
        for (const c of configs) {
            const cat = setupCategoryForEvent(c.event);
            if (!groups[cat]) groups[cat] = [];
            groups[cat].push(c);
        }

        const lines = [
            `**Estado:** ${cfg.enabled ? '✅ Activado' : '❌ Desactivado'}`,
            `**Ignorar bots:** ${cfg.ignoreBots ? '✅' : '❌'}`,
            `**Canales ignorados:** ${cfg.ignoredChannels.length > 0 ? cfg.ignoredChannels.map((id) => `<#${id}>`).join(', ') : '_ninguno_'}`,
            `**Roles ignorados:** ${cfg.ignoredRoles.length > 0 ? cfg.ignoredRoles.map((id) => `<@&${id}>`).join(', ') : '_ninguno_'}`,
            '',
        ];

        if (configs.length === 0) {
            lines.push('_Sin eventos asignados. Usa `/logger set` o `/logger setup`._');
        } else {
            for (const [cat, list] of Object.entries(groups)) {
                lines.push(`**${CATEGORY_NAMES[cat] ?? cat}**`);
                for (const c of list) {
                    lines.push(
                        `  ${c.enabled ? '🟢' : '⏸️'} \`${c.event}\` → <#${c.channelId}> ${c.useEmbed ? '📦' : '📝'} ${c.color}`,
                    );
                }
            }
        }

        return interaction.reply({
            embeds: [EmbedUtils.createInfoEmbed('⚙️ Configuración del logger', lines.join('\n'))],
            flags: 64,
        });
    }

    /**
     * /logger test — envía un evento de prueba al canal configurado.
     */
    async test(interaction) {
        const cfg = await settings().findSettings(interaction.guildId);

        if (!cfg?.enabled) {
            return interaction.reply({
                embeds: [
                    EmbedUtils.createWarningEmbed('Sistema desactivado', 'Actívalo primero con `/logger enable`.'),
                ],
                flags: 64,
            });
        }

        // Payload de prueba genérico (se reutiliza el builder real)
        const mockData = {
            content: 'Este es un mensaje de prueba del sistema de logs.',
            authorTag: interaction.user.tag,
            authorId: interaction.user.id,
            channelId: interaction.channelId,
            attachmentsCount: 0,
            avatarUrl: interaction.user.displayAvatarURL({ size: 64 }),
            messageId: '000000000000000000',
            createdAt: new Date(),
        };

        const results: string[] = [];
        for (const event of VALID_EVENTS) {
            try {
                const payload = this._buildEventPayload(event, mockData);
                await this.dispatchLog(interaction.guild, event, payload);
                results.push(`✅ ${event}`);
            } catch (err) {
                results.push(`❌ ${event}: ${err.message}`);
            }
        }

        // Resumen (los eventos sin canal asignado se omiten en silencio por dispatchLog)
        const configs = await settings().listConfigs(interaction.guildId);
        const configured = new Set(configs.filter((c) => c.enabled).map((c) => c.channelId));

        return interaction.reply({
            embeds: [
                EmbedUtils.createInfoEmbed(
                    '🧪 Prueba completada',
                    `Se procesaron **${VALID_EVENTS.length}** eventos.\n` +
                        `Canales destino configurados: **${configured.size}**.\n` +
                        'Revisa los canales de logs para ver el formato.',
                ),
            ],
            flags: 64,
        });
    }

    /**
     * /logger setup — crea la estructura de canales de logs y asigna eventos.
     */
    async setup(interaction) {
        await interaction.deferReply({ flags: 64 });

        // 1. Categoría contenedora
        let category =
            interaction.guild.channels.cache.find((c) => c.type === 4 && c.name.toLowerCase().includes('logs')) ?? null;

        if (!category) {
            try {
                category = await interaction.guild.channels.create({
                    name: '📋 logs',
                    type: 4, // GuildCategory
                    reason: 'Setup automático del logger',
                });
            } catch (_err) {
                return interaction.editReply({
                    embeds: [EmbedUtils.createErrorEmbed('Sin permisos', 'Necesito permiso para gestionar canales.')],
                });
            }
        }

        // 2. Un canal por categoría + asignación de eventos
        const created: string[] = [];
        for (const [cat] of Object.entries(CATEGORY_NAMES)) {
            const channelName = `logs-${cat}`;
            let channel =
                interaction.guild.channels.cache.find((c) => c.parentId === category.id && c.name === channelName) ??
                null;

            if (!channel) {
                try {
                    channel = await interaction.guild.channels.create({
                        name: channelName,
                        type: 0, // GuildText
                        parent: category.id,
                        reason: 'Setup automático del logger',
                    });
                    created.push(channelName);
                } catch (err) {
                    Logger.warn(`[LoggerService] No se pudo crear #${channelName}: ${err.message}`);
                    continue;
                }
            }

            const events = VALID_EVENTS.filter((e) => setupCategoryForEvent(e) === cat);
            for (const event of events) {
                await settings().upsertConfig(interaction.guild.id, event, {
                    channelId: channel.id,
                    enabled: true,
                    useEmbed: true,
                    color: '#7C5CFF',
                });
            }
        }

        // 3. Activar sistema
        await settings().setEnabled(interaction.guild.id, true);

        return interaction.editReply({
            embeds: [
                EmbedUtils.createSuccessEmbed(
                    'Logger configurado',
                    `Categoría ${category} lista con **${Object.keys(CATEGORY_NAMES).length}** canales ` +
                        `(${created.length > 0 ? `creados: ${created.join(', ')}` : 'ya existían'}).\n` +
                        `**${VALID_EVENTS.length}** eventos asignados y sistema activado.\n` +
                        'Ajusta canales o desactiva eventos con `/logger set|toggle`.',
                ),
            ],
        });
    }

    /**
     * Actualiza opciones globales (usado por /logger options).
     */
    async updateGlobalOptions(guildId, options) {
        return settings().updateOptions(guildId, options);
    }

    // ─────────────────────────────────────────
    // PAYLOADS
    // ─────────────────────────────────────────

    /**
     * Construye el payload de log para un evento.
     */
    _buildEventPayload(event, data = {}) {
        return buildLogPayload(event, data);
    }

    // ─────────────────────────────────────────
    // DISPATCH
    // ─────────────────────────────────────────

    /**
     * Envía un payload al canal configurado para el evento.
     */
    async dispatchLog(guild, event, payload) {
        try {
            const resolved = await dispatcher().execute({ guildId: guild.id, event });
            if (!resolved.dispatch) return;

            const channel =
                guild.channels.cache.get(resolved.channelId) ??
                (await guild.channels.fetch(resolved.channelId).catch(() => null));

            if (!(await this._canSend(channel))) {
                Logger.warn(`[LoggerService] Sin acceso al canal de logs (${guild.name})`);
                return;
            }

            if (resolved.useEmbed === false) {
                await channel.send(renderPlainLog(payload)).catch(() => null);
            } else {
                const embed = new EmbedBuilder()
                    .setTitle(payload.title ?? 'Log')
                    .setDescription(payload.description ?? null)
                    .setColor((resolved.color || categoryColorForEvent(event)) as ColorResolvable)
                    .setTimestamp(payload.timestamp ?? null);

                for (const field of payload.fields ?? []) {
                    embed.addFields({ name: field.name, value: field.value, inline: field.inline || false });
                }
                if (payload.thumbnail) embed.setThumbnail(payload.thumbnail);
                if (payload.footer) embed.setFooter({ text: payload.footer });

                await channel.send({ embeds: [embed] }).catch(() => null);
            }
        } catch (err) {
            Logger.error(`[LoggerService] dispatchLog: ${err.message}`);
        }
    }

    /**
     * ¿Puedo enviar mensajes ahí? (canal de texto, no hilo, con permisos)
     * @private
     */
    async _canSend(channel) {
        if (!channel?.isTextBased?.() || channel.isThread?.() || channel.isVoiceBased?.()) return false;
        try {
            const me = channel.guild?.members?.me;
            return (
                channel.permissionsFor(me)?.has(PermissionFlagsBits.ViewChannel) &&
                channel.permissionsFor(me)?.has(PermissionFlagsBits.SendMessages)
            );
        } catch {
            return false;
        }
    }
}

export default new LoggerService();
