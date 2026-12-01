/**
 * events/roleUpdate.js
 */
'use strict';

import type { APIEmbedField } from 'discord.js';

import loggerService from '../services/loggerService.js';
import Logger from '../utils/logger.js';

export default {
    name: 'roleUpdate',

    async execute(oldRole, newRole) {
        try {
            const changes: APIEmbedField[] = [];

            if (oldRole.name !== newRole.name)
                changes.push({ name: '📛 Nombre', value: `\`${oldRole.name}\` → \`${newRole.name}\``, inline: true });

            if (oldRole.hexColor !== newRole.hexColor)
                changes.push({
                    name: '🎨 Color',
                    value: `\`${oldRole.hexColor}\` → \`${newRole.hexColor}\``,
                    inline: true,
                });

            if (oldRole.hoist !== newRole.hoist)
                changes.push({
                    name: '📌 Mostrar separado',
                    value: `${oldRole.hoist ? '✅' : '❌'} → ${newRole.hoist ? '✅' : '❌'}`,
                    inline: true,
                });

            if (oldRole.mentionable !== newRole.mentionable)
                changes.push({
                    name: '🔔 Mencionable',
                    value: `${oldRole.mentionable ? '✅' : '❌'} → ${newRole.mentionable ? '✅' : '❌'}`,
                    inline: true,
                });

            if (!changes.length) return; // Sin cambios relevantes

            const payload = loggerService._buildEventPayload('ROLE_UPDATE', {
                roleName: newRole.name,
                roleId: newRole.id,
                changes,
            });

            await loggerService.dispatchLog(newRole.guild, 'ROLE_UPDATE', payload);
        } catch (err) {
            Logger.error(`[roleUpdate] ${err.message}`);
        }
    },
};
