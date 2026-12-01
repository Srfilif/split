const levelService = require('../services/levelService');
const automodService = require('../services/automodService');
const Logger = require('../utils/logger');

/**
 * Evento: messageCreate
 * @description Analiza el mensaje con AutoMod y otorga XP (sistema de niveles)
 * @param {import('discord.js').Message} message
 */
module.exports = {
    name: 'messageCreate',
    description: 'Mensaje nuevo en un servidor (automod + XP del sistema de niveles)',

    async execute(message) {
        // Ignorar DMs y bots
        if (!message.guild || message.author.bot) return;

        // 1) AutoMod primero: si actuó, el mensaje fue eliminado → no dar XP
        try {
            const result = await automodService.handleMessage(message);
            if (result.action) return; // violación procesada (delete/timeout/kick/ban)
        } catch (error) {
            // El automod nunca debe romper el flujo
            Logger.error(`[messageCreate] Error en automod: ${error.message}`);
        }

        // 2) XP de niveles
        try {
            await levelService.handleMessage(message);
        } catch (error) {
            // Nunca romper por un fallo de XP: solo registrar
            Logger.error(`[messageCreate] Error otorgando XP: ${error.message}`);
        }
    },
};
