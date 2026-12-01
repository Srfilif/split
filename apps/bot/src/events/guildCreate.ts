/**
 * events/guildCreate.ts
 * El bot entra (o vuelve) a un servidor: se cancela cualquier borrado de datos pendiente.
 */
import dataRetentionService from '../services/dataRetentionService.js';
import Logger from '../utils/logger.js';

export default {
    name: 'guildCreate',

    async execute(guild) {
        try {
            await dataRetentionService.onGuildAdded(guild);
        } catch (error) {
            Logger.error(`[guildCreate] ${error.message}`);
        }
    },
};
