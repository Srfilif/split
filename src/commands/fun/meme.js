// meme.js
const { SlashCommandBuilder } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');
const axios = require('axios');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('meme')
        .setDescription('Envía un meme aleatorio.'),
    category: 'Fun',
    cooldown: 5,
    async execute(interaction) {
        try {
            const response = await axios.get('https://meme-api.com/gimme');
            const meme = response.data;
            const embed = EmbedUtils.createInfoEmbed(
                meme.title,
                `Autor: ${meme.author}`
            );
            embed.setImage(meme.url);
            embed.setFooter({ text: `Subreddit: r/${meme.subreddit}` });
            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            const errorEmbed = EmbedUtils.createErrorEmbed(
                'Error al obtener el meme',
                'No pude obtener un meme en este momento. Inténtalo de nuevo más tarde.'
            );
            await interaction.reply({ embeds: [errorEmbed], ephemeral: true });
        }
    }
};