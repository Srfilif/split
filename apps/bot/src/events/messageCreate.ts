import levelService from '../services/levelService.js';
import automodService from '../services/automodService.js';
import customCommandService from '../services/customCommandService.js';
import Logger from '../utils/logger.js';

/**
 * Evento: messageCreate
 * @description Analiza el mensaje con AutoMod y otorga XP (sistema de niveles)
 * @param {import('discord.js').Message} message
 */
export default {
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

        // 2) Comandos personalizados (!nombre)
        if (await customCommandService.handleMessage(message)) return;

        // 3) XP de niveles
        try {
            await levelService.handleMessage(message);
        } catch (error) {
            // Nunca romper por un fallo de XP: solo registrar
            Logger.error(`[messageCreate] Error otorgando XP: ${error.message}`);
        }
    },
};
