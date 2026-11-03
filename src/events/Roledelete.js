/**
 * events/roleDelete.js
 */
'use strict';

const loggerService = require('../services/loggerService');
const Logger = require('../utils/logger');


module.exports = {
  name: 'roleDelete',

  async execute(role) {
    try {
      const payload = loggerService._buildEventPayload('ROLE_DELETE', {
        roleName: role.name,
        roleId:   role.id
      });

      await loggerService.dispatchLog(role.guild, 'ROLE_DELETE', payload);

    } catch (err) {
      Logger.error(`[roleDelete] ${err.message}`);
    }
  }
};