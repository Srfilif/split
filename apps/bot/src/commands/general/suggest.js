const { SlashCommandBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('suggest')
        .setDescription('💡 Envía una sugerencia para mejorar el servidor'),

    async execute(interaction) {
        const modal = new ModalBuilder()
            .setCustomId('suggest_modal')
            .setTitle('💡 Nueva sugerencia')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('suggest_content')
                        .setLabel('Tu sugerencia')
                        .setPlaceholder('Describe tu idea con detalle...')
                        .setStyle(TextInputStyle.Paragraph)
                        .setRequired(true)
                        .setMinLength(10)
                        .setMaxLength(2000)
                )
            );

        await interaction.showModal(modal);
        Logger.command(interaction.user.tag, 'suggest', interaction.guild?.name ?? 'DM');
    },
};
