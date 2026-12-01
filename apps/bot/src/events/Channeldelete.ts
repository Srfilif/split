/**
 * events/channelDelete.js
 */
'use strict';

import { ChannelType, AuditLogEvent } from 'discord.js';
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
    name: 'channelDelete',

    async execute(channel) {
        try {
            if (!channel.guild) return;

            await new Promise((r) => {
                setTimeout(r, 500);
            });

            let executor = 'Desconocido';

            try {
                const logs = await channel.guild.fetchAuditLogs({
                    limit: 1,
                    type: AuditLogEvent.ChannelDelete,
                });

                const entry = logs.entries.first();
                if (entry && entry.target.id === channel.id) {
                    executor = `<@${entry.executor.id}>`;
                }
            } catch {}

            const payload = loggerService._buildEventPayload('CHANNEL_DELETE', {
                channelName: channel.name,
                channelId: channel.id,
                channelType: CHANNEL_TYPE_NAMES[channel.type] ?? `Tipo ${channel.type}`,
                category: channel.parent?.name ?? null,
                executor,
                createdAt: Math.floor(Date.now() / 1000),
            });

            await loggerService.dispatchLog(channel.guild, 'CHANNEL_DELETE', payload);
        } catch (err) {
            Logger.error(`[channelDelete] ${err.message}`);
        }
    },
};
