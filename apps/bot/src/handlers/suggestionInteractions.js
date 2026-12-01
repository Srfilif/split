const suggestionService = require('../services/suggestionService');
const Logger = require('../utils/logger');
const EmbedUtils = require('../utils/embeds');

const PREFIX = 'sug_';

module.exports = {
    /**
     * Punto de entrada para interacciones de sugerencias.
     * @param {import('discord.js').Interaction} interaction
     * @returns {Promise<boolean>} true si la interacción era de sugerencias y fue manejada
     */
    async handle(interaction) {
        const customId = interaction.customId ?? '';

        const isButton = interaction.isButton() && customId.startsWith(PREFIX);
        const isModal = interaction.isModalSubmit() &&
            (customId.startsWith(PREFIX) || customId === 'suggest_modal');

        if (!isButton && !isModal) return false;

        try {
            // Modal de nueva sugerencia (abierto por /suggest)
            if (customId === 'suggest_modal') {
                await suggestionService.handleSubmitModal(interaction);
                return true;
            }

            // Botones de revisión
            if (customId.startsWith('sug_approve_')) {
                await suggestionService.handleApprove(interaction);
                return true;
            }
            if (customId.startsWith('sug_reject_modal_')) {
                await suggestionService.handleRejectModal(interaction);
                return true;
            }
            if (customId.startsWith('sug_reject_')) {
                await suggestionService.showRejectModal(interaction);
                return true;
            }

            // Botones de voto
            if (customId.startsWith('sug_up_')) {
                await suggestionService.handleVote(interaction, 'up');
                return true;
            }
            if (customId.startsWith('sug_down_')) {
                await suggestionService.handleVote(interaction, 'down');
                return true;
            }

            return false;
        } catch (err) {
            Logger.error(`[suggestionInteractions] ${err.message}`);
            const payload = {
                embeds: [EmbedUtils.createErrorEmbed('Error', 'Ocurrió un error procesando la sugerencia.')],
                flags: 64,
            };
            if (interaction.replied || interaction.deferred) {
                await interaction.followUp(payload).catch(() => {});
            } else {
                await interaction.reply(payload).catch(() => {});
            }
            return true;
        }
    },
};
