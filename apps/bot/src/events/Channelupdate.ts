/**
 * events/channelUpdate.js
 */
'use strict';

import type { APIEmbedField } from 'discord.js';

import { AuditLogEvent, PermissionsBitField } from 'discord.js';
import loggerService from '../services/loggerService.js';
import Logger from '../utils/logger.js';

export default {
    name: 'channelUpdate',

    async execute(oldChannel, newChannel) {
        try {
            if (!newChannel.guild) return;

            const changes: APIEmbedField[] = [];

            // 🧠 Nombre
            if (oldChannel.name !== newChannel.name) {
                changes.push({
                    name: '📛 Nombre',
                    value: `\`${oldChannel.name}\` → \`${newChannel.name}\``,
                    inline: true,
                });
            }

            // 📝 Topic
            if (oldChannel.topic !== newChannel.topic) {
                changes.push({
                    name: '📝 Descripción',
                    value:
                        `**Antes:** ${oldChannel.topic || '`[vacía]`'}\n` +
                        `**Ahora:** ${newChannel.topic || '`[vacía]`'}`,
                });
            }

            // 🔞 NSFW
            if (oldChannel.nsfw !== newChannel.nsfw) {
                changes.push({
                    name: '🔞 NSFW',
                    value: `${oldChannel.nsfw ? '✅' : '❌'} → ${newChannel.nsfw ? '✅' : '❌'}`,
                    inline: true,
                });
            }

            // ⏱️ Slowmode
            if (oldChannel.rateLimitPerUser !== newChannel.rateLimitPerUser) {
                changes.push({
                    name: '⏱️ Slowmode',
                    value: `${oldChannel.rateLimitPerUser}s → ${newChannel.rateLimitPerUser}s`,
                    inline: true,
                });
            }

            // 📂 Categoría
            if (oldChannel.parentId !== newChannel.parentId) {
                changes.push({
                    name: '📂 Categoría',
                    value:
                        `${oldChannel.parent?.name ?? '`[ninguna]`'} → ` +
                        `${newChannel.parent?.name ?? '`[ninguna]`'}`,
                    inline: true,
                });
            }

            // 🎚️ Bitrate
            if (oldChannel.bitrate !== newChannel.bitrate) {
                changes.push({
                    name: '🎚️ Bitrate',
                    value: `${oldChannel.bitrate / 1000 || 0}kbps → ${newChannel.bitrate / 1000 || 0}kbps`,
                    inline: true,
                });
            }

            // 👥 Límite usuarios
            if (oldChannel.userLimit !== newChannel.userLimit) {
                changes.push({
                    name: '👥 Límite',
                    value: `${oldChannel.userLimit || '∞'} → ${newChannel.userLimit || '∞'}`,
                    inline: true,
                });
            }

            // 🔐 Visibilidad
            try {
                const everyone = newChannel.guild.roles.everyone;

                const oldPerms = oldChannel.permissionOverwrites.resolve(everyone.id);
                const newPerms = newChannel.permissionOverwrites.resolve(everyone.id);

                const oldPrivate = oldPerms?.deny?.has(PermissionsBitField.Flags.ViewChannel);
                const newPrivate = newPerms?.deny?.has(PermissionsBitField.Flags.ViewChannel);

                if (oldPrivate !== newPrivate) {
                    changes.push({
                        name: '🔐 Visibilidad',
                        value: `${oldPrivate ? '🔒 Privado' : '🌍 Público'} → ${newPrivate ? '🔒 Privado' : '🌍 Público'}`,
                        inline: true,
                    });
                }
            } catch {}

            if (!changes.length) return;

            // 👤 Audit logs
            await new Promise((r) => {
                setTimeout(r, 500);
            });

            let executor = 'Desconocido';

            try {
                const logs = await newChannel.guild.fetchAuditLogs({
                    limit: 1,
                    type: AuditLogEvent.ChannelUpdate,
                });

                const entry = logs.entries.first();

                if (entry && entry.target.id === newChannel.id) {
                    executor = `<@${entry.executor.id}>`;
                }
            } catch {}

            const payload = loggerService._buildEventPayload('CHANNEL_UPDATE', {
                channelId: newChannel.id,
                executor,
                changes,
                updatedAt: Math.floor(Date.now() / 1000),
            });

            await loggerService.dispatchLog(newChannel.guild, 'CHANNEL_UPDATE', payload);
        } catch (err) {
            Logger.error(`[channelUpdate] ${err.message}`);
        }
    },
};
