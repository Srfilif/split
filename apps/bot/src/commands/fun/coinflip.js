// coinflip.js
const { SlashCommandBuilder } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('coinflip')
        .setDescription('Lanza una moneda al aire.'),
    category: 'Fun',
    cooldown: 2,
    async execute(interaction) {
        const result = Math.random() < 0.5 ? 'Cara' : 'Cruz';
        const embed = EmbedUtils.createInfoEmbed(
            '🪙 Lanzamiento de Moneda',
            `¡La moneda ha caído en **${result}**!`
        );
        await interaction.reply({ embeds: [embed] });
    }
};