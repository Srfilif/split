const { SlashCommandBuilder } = require('discord.js');
const axios = require('axios');
const EmbedUtils = require('../../utils/embeds');
const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName("run")
        .setDescription("Huye corriendo con un GIF."),

    category: 'Acciones',
    cooldown: 5,
    permissions: [],

    async execute(interaction) {
        try {
            const response = await axios.get('https://nekos.best/api/v2/run');
            const { url, anime_name, artist_href } = response.data.results[0];
            const sender = `<@${interaction.user.id}>`;
            const description = `🏃 ${sender} sale corriendo del lugar`;

            const embed = EmbedUtils.createInfoEmbed("🏃 ¡Corre!", description)
                .setImage(url)
                .setFooter({ text: `Anime: ${anime_name ?? 'Desconocido'}`, iconURL: interaction.user.displayAvatarURL() });
            if (artist_href) embed.setURL(artist_href);

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            Logger.error(`[roleplay/run] ${error.message ?? error}`);
            await interaction.reply({ content: '❌ Ocurrió un error al obtener el GIF.', flags: 64 });
        }
    },
};
