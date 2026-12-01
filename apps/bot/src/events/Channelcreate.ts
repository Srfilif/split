/**
 * events/channelCreate.js
 */
'use strict';

import { ChannelType, AuditLogEvent, PermissionsBitField } from 'discord.js';
import loggerService from '../services/loggerService.js';
import Logger from '../utils/logger.js';

const CHANNEL_TYPE_NAMES = {
    [ChannelType.GuildText]: '📝 Texto',
    [ChannelType.GuildVoice]: '🔊 Voz',
    [ChannelType.GuildCategory]: '📂 Categoría',
    [ChannelType.GuildAnnouncement]: '📢 Anuncios',
    [ChannelType.GuildForum]: '💬 Foro',
    [ChannelType.GuildStageVoice]: '🎙️ Escenario',
    [ChannelType.GuildMedia]: '🖼️ Media',
};

export default {
    name: 'channelCreate',

    async execute(channel) {
        try {
            if (!channel.guild) return;

            // 🔹 Esperar un poco para asegurar audit logs
            await new Promise((r) => {
                setTimeout(r, 500);
            });

            // 🔹 Obtener quién creó el canal
            let executor = 'Desconocido';

            try {
                const logs = await channel.guild.fetchAuditLogs({
                    limit: 1,
                    type: AuditLogEvent.ChannelCreate,
                });

                const entry = logs.entries.first();

                if (entry && entry.target.id === channel.id) {
                    executor = `<@${entry.executor.id}>`;
                }
            } catch (_e) {
                executor = 'Desconocido';
            }

            // 🔹 Visibilidad (público / privado)
            let visibility = '🌍 Público';

            try {
                const everyone = channel.guild.roles.everyone;
                const perms = channel.permissionOverwrites.resolve(everyone.id);

                if (perms?.deny?.has(PermissionsBitField.Flags.ViewChannel)) {
                    visibility = '🔒 Privado';
                }
            } catch {}

            // 🔹 Extras
            const topic = channel.topic || null;
            const userLimit = channel.userLimit || null;
            const bitrate = channel.bitrate ? `${channel.bitrate / 1000} kbps` : null;

            const payload = loggerService._buildEventPayload('CHANNEL_CREATE', {
                channel: `<#${channel.id}>`, // mención real
                channelName: channel.name,
                channelId: channel.id,
                channelType: CHANNEL_TYPE_NAMES[channel.type] ?? `Tipo ${channel.type}`,
                category: channel.parent?.name ?? null,
                executor,
                visibility,
                topic,
                userLimit,
                bitrate,
                createdAt: Math.floor(Date.now() / 1000),
            });

            await loggerService.dispatchLog(channel.guild, 'CHANNEL_CREATE', payload);
        } catch (err) {
            Logger.error(`[channelCreate] ${err.message}`);
        }
    },
};
