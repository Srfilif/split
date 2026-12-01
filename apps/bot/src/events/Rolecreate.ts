/**
 * events/roleCreate.js
 */
'use strict';

import loggerService from '../services/loggerService.js';
import Logger from '../utils/logger.js';

export default {
    name: 'roleCreate',

    async execute(role) {
        try {
            const payload = loggerService._buildEventPayload('ROLE_CREATE', {
                roleName: role.name,
                roleId: role.id,
                roleColor: role.hexColor !== '#000000' ? role.hexColor : null,
                rolePosition: role.position,
                mentionable: role.mentionable,
            });

            await loggerService.dispatchLog(role.guild, 'ROLE_CREATE', payload);
        } catch (err) {
            Logger.error(`[roleCreate] ${err.message}`);
        }
    },
};
