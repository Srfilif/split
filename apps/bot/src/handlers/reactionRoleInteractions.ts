import type { ButtonInteraction } from 'discord.js';
import reactionRoleService from '../services/reactionRoleService.js';
import Logger from '../utils/logger.js';

export default {
    /** @returns true si la interacción era de reaction roles y fue manejada */
    async handle(interaction: { isButton(): boolean; customId?: string }): Promise<boolean> {
        if (!interaction.isButton() || !interaction.customId?.startsWith('rr:')) return false;
        try {
            return await reactionRoleService.handleButton(interaction as ButtonInteraction);
        } catch (err) {
            Logger.error(`[reactionRoleInteractions] ${(err as Error).message}`);
            const btn = interaction as ButtonInteraction;
            if (!btn.replied && !btn.deferred) {
                await btn.reply({ content: '❌ Ocurrió un error.', flags: 64 }).catch(() => {});
            }
            return true;
        }
    },
};
