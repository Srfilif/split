import { SlashCommandBuilder } from 'discord.js';
import EmbedUtils from '../../utils/embeds.js';
import nekosApi from '../../utils/nekosApi.js';

export default {
    data: new SlashCommandBuilder().setName('neko').setDescription('🐱 Muestra una neko (catgirl) aleatoria de anime'),

    category: 'Fun',
    cooldown: 3,

    async execute(interaction) {
        await interaction.deferReply();

        const image = await nekosApi.fetchSafeImage(['Catgirl']);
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

        const embed = EmbedUtils.createInfoEmbed('🐱 ¡Nya!', 'Una adorable neko para ti:')
            .setImage(image.url)
            .setColor(image.color);

        if (image.artist) {
            embed.setFooter({ text: `🎨 Artista: ${image.artist}` });
        }

        await interaction.editReply({ embeds: [embed] });
    },
};
