// dice.js
const { SlashCommandBuilder } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('dice')
        .setDescription('Tira un dado. Por defecto, un dado de 6 caras.')
        .addIntegerOption(option =>
            option.setName('lados')
                .setDescription('El número de lados del dado (por defecto: 6).')
                .setRequired(false)
        ),
    category: 'Fun',
    cooldown: 2,
    async execute(interaction) {
        const sides = interaction.options.getInteger('lados') || 6;
        if (sides < 2 || sides > 1000) {
            const errorEmbed = EmbedUtils.createErrorEmbed(
                'Error en el dado',
                'El número de lados debe estar entre 2 y 1000.'
            );
            return await interaction.reply({ embeds: [errorEmbed], ephemeral: true });
        }
        const roll = Math.floor(Math.random() * sides) + 1;
        const embed = EmbedUtils.createInfoEmbed(
            '🎲 Tirada de Dado',
            `Has tirado un dado de **${sides}** caras y el resultado es: **${roll}**`
        );
        await interaction.reply({ embeds: [embed] });
    }
};