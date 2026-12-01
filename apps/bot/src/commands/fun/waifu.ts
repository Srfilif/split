import { SlashCommandBuilder } from 'discord.js';
import EmbedUtils from '../../utils/embeds.js';
import nekosApi from '../../utils/nekosApi.js';

export default {
    data: new SlashCommandBuilder().setName('waifu').setDescription('🌸 Muestra una waifu aleatoria de anime'),

    category: 'Fun',
    cooldown: 3,

    async execute(interaction) {
        await interaction.deferReply();

        const image = await nekosApi.fetchSafeImage(['Girl']);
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

        const embed = EmbedUtils.createInfoEmbed('🌸 Waifu aleatoria', '¡Aquí tienes tu waifu de la suerte!')
            .setImage(image.url)
            .setColor(image.color);

        if (image.artist) {
            embed.setFooter({ text: `🎨 Artista: ${image.artist}` });
        }

        await interaction.editReply({ embeds: [embed] });
    },
};
