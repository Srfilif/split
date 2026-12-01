import { SlashCommandBuilder } from 'discord.js';
import EmbedUtils from '../../utils/embeds.js';
import nekosApi from '../../utils/nekosApi.js';

export default {
    data: new SlashCommandBuilder().setName('maid').setDescription('👗 Muestra una maid de anime aleatoria'),

    category: 'Anime',
    cooldown: 3,

    async execute(interaction) {
        await interaction.deferReply();

        const image = await nekosApi.fetchSafeImage(['Maid']);
        if (!image) {
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed(
                        'Error',
                        'No pude obtener una imagen en este momento. Inténtalo de nuevo más tarde.',
                    ),
                ],
            });
        }

        const embed = EmbedUtils.createInfoEmbed(
            '👗 ¡Bienvenido a la mansión!',
            '¿En qué puede servirte la doncella de hoy?',
        )
            .setImage(image.url)
            .setColor(image.color);

        if (image.artist) {
            embed.setFooter({ text: `🎨 Artista: ${image.artist}` });
        }

        await interaction.editReply({ embeds: [embed] });
    },
};
