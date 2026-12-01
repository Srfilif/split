/**
 * events/inviteCreate.js
 */
'use strict';

import loggerService from '../services/loggerService.js';
import inviteService from '../services/inviteService.js';
import Logger from '../utils/logger.js';

export default {
    name: 'inviteCreate',

    async execute(invite) {
        try {
            if (!invite.guild) return;
            inviteService.onInviteCreate(invite);

            const expiresAt = invite.expiresAt ? `<t:${Math.floor(invite.expiresAt.getTime() / 1000)}:R>` : 'Nunca';

            const payload = loggerService._buildEventPayload('INVITE_CREATE', {
                user: invite.inviter?.tag ?? 'Desconocido',
                userId: invite.inviter?.id ?? '?',
                inviteCode: invite.code,
                channel: invite.channel?.toString() ?? '`[desconocido]`',
                expiresAt,
                maxUses: invite.maxUses,
            });

            await loggerService.dispatchLog(invite.guild, 'INVITE_CREATE', payload);
        } catch (err) {
            Logger.error(`[inviteCreate] ${err.message}`);
        }
    },
};
