/**
 * events/guildUpdate.js
 */
'use strict';

import type { APIEmbedField } from 'discord.js';

import loggerService from '../services/loggerService.js';
import Logger from '../utils/logger.js';

const VERIFICATION_LEVELS = ['Ninguno', 'Bajo', 'Medio', 'Alto', 'Muy Alto'];
const CONTENT_FILTERS = ['Desactivado', 'Sin roles', 'Todos los miembros'];

export default {
    name: 'guildUpdate',

    async execute(oldGuild, newGuild) {
        try {
            const changes: APIEmbedField[] = [];

            // 📝 Nombre
            if (oldGuild.name !== newGuild.name) {
                changes.push({
                    name: '📛 Nombre',
                    value: `\`${oldGuild.name}\` → \`${newGuild.name}\``,
                    inline: true,
                });
            }

            // 🖼️ Icono
            if (oldGuild.icon !== newGuild.icon) {
                changes.push({
                    name: '🖼️ Ícono',
                    value: `[Ver nuevo ícono](${newGuild.iconURL({ dynamic: true })})`,
                    inline: true,
                });
            }

            // 🖼️ Banner
            if (oldGuild.banner !== newGuild.banner) {
                changes.push({
                    name: '🖼️ Banner',
                    value: 'El banner del servidor fue cambiado.',
                    inline: true,
                });
            }

            // 🔒 Verificación
            if (oldGuild.verificationLevel !== newGuild.verificationLevel) {
                changes.push({
                    name: '🔒 Verificación',
                    value: `${VERIFICATION_LEVELS[oldGuild.verificationLevel] ?? '?'} → ${VERIFICATION_LEVELS[newGuild.verificationLevel] ?? '?'}`,
                    inline: true,
                });
            }

            // 🛡️ Filtro contenido
            if (oldGuild.explicitContentFilter !== newGuild.explicitContentFilter) {
                changes.push({
                    name: '🛡️ Filtro contenido',
                    value: `${CONTENT_FILTERS[oldGuild.explicitContentFilter] ?? '?'} → ${CONTENT_FILTERS[newGuild.explicitContentFilter] ?? '?'}`,
                    inline: true,
                });
            }

            // 📢 Canal sistema
            if (oldGuild.systemChannelId !== newGuild.systemChannelId) {
                changes.push({
                    name: '📢 Canal sistema',
                    value:
                        `${oldGuild.systemChannelId ? `<#${oldGuild.systemChannelId}>` : '`[ninguno]`'} → ` +
                        `${newGuild.systemChannelId ? `<#${newGuild.systemChannelId}>` : '`[ninguno]`'}`,
                    inline: true,
                });
            }

            // 😴 AFK Channel
            if (oldGuild.afkChannelId !== newGuild.afkChannelId) {
                changes.push({
                    name: '😴 Canal AFK',
                    value:
                        `${oldGuild.afkChannelId ? `<#${oldGuild.afkChannelId}>` : '`[ninguno]`'} → ` +
                        `${newGuild.afkChannelId ? `<#${newGuild.afkChannelId}>` : '`[ninguno]`'}`,
                    inline: true,
                });
            }

            // ⏱️ AFK Timeout
            if (oldGuild.afkTimeout !== newGuild.afkTimeout) {
                changes.push({
                    name: '⏱️ Tiempo AFK',
                    value: `${oldGuild.afkTimeout}s → ${newGuild.afkTimeout}s`,
                    inline: true,
                });
            }

            if (!changes.length) return;

            // 🔍 Audit Logs (quién hizo el cambio)
            let executor = 'Desconocido';

            try {
                const audit = await newGuild.fetchAuditLogs({ limit: 1, type: 1 });
                const entry = audit.entries.first();

                if (entry?.executor) {
                    executor = `<@${entry.executor.id}>`;
                }
            } catch {}

            const payload = loggerService._buildEventPayload('GUILD_UPDATE', {
                changes,
                executor,
                icon: newGuild.iconURL({ dynamic: true }),
                guildId: newGuild.id,
                createdAt: Math.floor(Date.now() / 1000),
            });

            await loggerService.dispatchLog(newGuild, 'GUILD_UPDATE', payload);
        } catch (err) {
            Logger.error(`[guildUpdate] ${err.message ?? err}`);
        }
    },
};
