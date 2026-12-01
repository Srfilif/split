/**
 * events/roleDelete.js
 */
'use strict';

import loggerService from '../services/loggerService.js';
import Logger from '../utils/logger.js';

export default {
    name: 'roleDelete',

    async execute(role) {
        try {
            const payload = loggerService._buildEventPayload('ROLE_DELETE', {
                roleName: role.name,
                roleId: role.id,
            });

            await loggerService.dispatchLog(role.guild, 'ROLE_DELETE', payload);
        } catch (err) {
            Logger.error(`[roleDelete] ${err.message}`);
        }
    },
};
