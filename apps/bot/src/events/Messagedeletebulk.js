/**
 * events/messageDeleteBulk.js
 */
'use strict';

const loggerService = require('../services/loggerService');
const Logger = require('../utils/logger');


module.exports = {
  name: 'messageDeleteBulk',

  async execute(messages, channel) {
    try {
      if (!channel.guild) return;

      const payload = loggerService._buildEventPayload('MESSAGE_BULK_DELETE', {
        channel: channel.toString(),
        count:   messages.size
      });

      await loggerService.dispatchLog(channel.guild, 'MESSAGE_BULK_DELETE', payload);

    } catch (err) {
      Logger.error(`[messageDeleteBulk] ${err.message}`);
    }
  }
};