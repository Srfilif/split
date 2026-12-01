const { SlashCommandBuilder } = require('discord.js');
const axios = require('axios');
const EmbedUtils = require('../../utils/embeds');
const Logger = require('../../utils/logger');


module.exports = {
    data: new SlashCommandBuilder()
        .setName('clap')
        .setDescription('Aplaude con un GIF animado.'),

    category: 'Acciones',
    cooldown: 5,
    permissions: [],

    async execute(interaction) {
        try {
            const response = await axios.get('https://nekos.best/api/v2/clap');
            const { url, anime_name, artist_href, artist_name } = response.data.results[0];

            const embed = EmbedUtils.createInfoEmbed(
                '👏 ¡Aplausos!',
                `Un aplauso desde **${anime_name}**`
            )
                .setImage(url)
                .setFooter({ text: `Arte por: ${artist_name || anime_name}`, iconURL: interaction.user.displayAvatarURL() });

            if (artist_href) embed.setURL(artist_href);

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            Logger.error(error);
            await interaction.reply({ content: '❌ Ocurrió un error al obtener la imagen.', flags: 64 });
        }
    },
};
