import type { ButtonInteraction } from 'discord.js';
import pollService from '../services/pollService.js';
import Logger from '../utils/logger.js';

export default {
    /** @returns true si la interacción era de encuestas y fue manejada */
    async handle(interaction: { isButton(): boolean; customId?: string }): Promise<boolean> {
        if (!interaction.isButton() || !interaction.customId?.startsWith('poll:')) return false;
        try {
            return await pollService.handleButton(interaction as ButtonInteraction);
        } catch (err) {
            Logger.error(`[pollInteractions] ${(err as Error).message}`);
            const btn = interaction as ButtonInteraction;
            if (!btn.replied && !btn.deferred) await btn.reply({ content: '❌ Error.', flags: 64 }).catch(() => {});
            return true;
        }
    },
};
