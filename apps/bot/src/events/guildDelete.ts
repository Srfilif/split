/**
 * events/guildDelete.ts
 * El bot salió o fue expulsado del servidor: se programa el borrado de sus datos.
 */
import dataRetentionService from '../services/dataRetentionService.js';
import Logger from '../utils/logger.js';

export default {
    name: 'guildDelete',

    async execute(guild) {
        try {
            await dataRetentionService.onGuildRemoved(guild);
        } catch (error) {
            Logger.error(`[guildDelete] ${error.message}`);
        }
    },
};
