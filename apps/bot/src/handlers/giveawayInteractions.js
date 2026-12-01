const giveawayService = require('../services/giveawayService');
const Logger = require('../utils/logger');
const EmbedUtils = require('../utils/embeds');

module.exports = {
    /**
     * Punto de entrada para interacciones de giveaways.
     * @param {import('discord.js').ButtonInteraction} interaction
     * @returns {Promise<boolean>} true si la interacción era de giveaways y fue manejada
     */
    async handle(interaction) {
        if (!interaction.isButton() || !interaction.customId.startsWith('giveaway_')) {
            return false;
        }

        try {
            if (interaction.customId.startsWith('giveaway_join_')) {
                await giveawayService.handleJoin(interaction);
                return true;
            }
        } catch (err) {
            Logger.error(`[giveawayInteractions] ${err.message}`);
            const payload = {
                embeds: [EmbedUtils.createErrorEmbed('Error', 'Ocurrió un error procesando tu participación.')],
                flags: 64,
            };
            if (interaction.replied || interaction.deferred) {
                await interaction.followUp(payload).catch(() => {});
            } else {
                await interaction.reply(payload).catch(() => {});
            }
            return true;
        }

        return false;
    },
};
