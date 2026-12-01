import { SlashCommandBuilder } from 'discord.js';
import axios from 'axios';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder().setName('laugh').setDescription('Ríete a carcajadas con un GIF.'),

    category: 'Acciones',
    cooldown: 5,
    permissions: [] as bigint[],

    async execute(interaction) {
        try {
            const response = await axios.get('https://nekos.best/api/v2/laugh');
            const { url, anime_name, artist_href } = response.data.results[0];
            const sender = `<@${interaction.user.id}>`;
            const description = `😂 ${sender} se ríe a carcajadas`;

            const embed = EmbedUtils.createInfoEmbed('😂 JAJAJA', description)
                .setImage(url)
                .setFooter({
                    text: `Anime: ${anime_name ?? 'Desconocido'}`,
                    iconURL: interaction.user.displayAvatarURL(),
                });
            if (artist_href) embed.setURL(artist_href);

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            Logger.error(`[roleplay/laugh] ${error.message ?? error}`);
            await interaction.reply({ content: '❌ Ocurrió un error al obtener el GIF.', flags: 64 });
        }
    },
};
