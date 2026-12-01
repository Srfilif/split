/**
 * events/inviteDelete.js
 */
'use strict';

import loggerService from '../services/loggerService.js';
import Logger from '../utils/logger.js';

export default {
    name: 'inviteDelete',

    async execute(invite) {
        try {
            if (!invite.guild) return;

            const payload = loggerService._buildEventPayload('INVITE_DELETE', {
                inviteCode: invite.code,
                channel: invite.channel?.toString() ?? '`[desconocido]`',
            });

            await loggerService.dispatchLog(invite.guild, 'INVITE_DELETE', payload);
        } catch (err) {
            Logger.error(`[inviteDelete] ${err.message}`);
        }
    },
};
