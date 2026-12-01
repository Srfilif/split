import type { ButtonInteraction } from 'discord.js';
import triviaService from '../services/triviaService.js';
import Logger from '../utils/logger.js';

export default {
    /** @returns true si la interacción era de trivia y fue manejada */
    async handle(interaction: { isButton(): boolean; customId?: string }): Promise<boolean> {
        if (!interaction.isButton() || !interaction.customId?.startsWith('trivia:')) return false;
        try {
            return await triviaService.handleButton(interaction as ButtonInteraction);
        } catch (err) {
            Logger.error(`[triviaInteractions] ${(err as Error).message}`);
            const btn = interaction as ButtonInteraction;
            if (!btn.replied && !btn.deferred) await btn.reply({ content: '❌ Error.', flags: 64 }).catch(() => {});
            return true;
        }
    },
};
