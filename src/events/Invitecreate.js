/**
 * events/inviteCreate.js
 */
'use strict';

const loggerService = require('../services/loggerService');
const Logger = require('../utils/logger');


module.exports = {
  name: 'inviteCreate',

  async execute(invite) {
    try {
      if (!invite.guild) return;

      const expiresAt = invite.expiresAt
        ? `<t:${Math.floor(invite.expiresAt.getTime() / 1000)}:R>`
        : 'Nunca';

      const payload = loggerService._buildEventPayload('INVITE_CREATE', {
        user:       invite.inviter?.tag ?? 'Desconocido',
        userId:     invite.inviter?.id  ?? '?',
        inviteCode: invite.code,
        channel:    invite.channel?.toString() ?? '`[desconocido]`',
        expiresAt,
        maxUses:    invite.maxUses
      });

      await loggerService.dispatchLog(invite.guild, 'INVITE_CREATE', payload);

    } catch (err) {
      Logger.error(`[inviteCreate] ${err.message}`);
    }
  }
};