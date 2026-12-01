import { SlashCommandBuilder } from 'discord.js';
import EmbedUtils from '../../utils/embeds.js';
import nekosApi from '../../utils/nekosApi.js';

export default {
    data: new SlashCommandBuilder()
        .setName('anime')
        .setDescription('🎌 Imágenes y arte de anime desde Nekos API')
        .addSubcommand((sub) =>
            sub
                .setName('neko')
                .setDescription('🐱 Arte anime aleatorio (catgirls, kemonomimi...)')
                .addStringOption((opt) =>
                    opt
                        .setName('tag')
                        .setDescription('Tag específico del arte')
                        .addChoices(
                            { name: '🐱 Catgirl', value: 'Catgirl' },
                            { name: '🐰 Bunny girl', value: 'Bunny girl' },
                            { name: '👩 Girl', value: 'Girl' },
                            { name: '👗 Maid', value: 'Maid' },
                        ),
                ),
        )
        .addSubcommand((sub) => sub.setName('random').setDescription('🎲 Ilustración anime completamente aleatoria')),

    category: 'Anime',
    cooldown: 3,

    async execute(interaction) {
        await interaction.deferReply();
        const sub = interaction.options.getSubcommand();

        // 'neko' con tag elegido o rotación entre tags temáticos; 'random' sin tag
        const tag = sub === 'random' ? [] : [interaction.options.getString('tag') ?? 'Catgirl'];

        const image = await nekosApi.fetchSafeImage(tag);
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

        const titles = {
            neko: '🐱 Arte anime',
            random: '🎲 Ilustración aleatoria',
        };

        const embed = EmbedUtils.createInfoEmbed(titles[sub], 'Imagen traída desde [Nekos API](https://nekosapi.com)')
            .setImage(image.url)
            .setColor(image.color);

        // Mostrar tags (máx 5, formateados bonito)
        if (image.tags.length > 0) {
            const prettyTags = image.tags
                .slice(0, 5)
                .map((t) => `\`${t.replace(/_/g, ' ')}\``)
                .join(' · ');
            embed.addFields({ name: '🏷️ Tags', value: prettyTags });
        }

        const footerParts: string[] = [];
        if (image.artist) footerParts.push(`🎨 ${image.artist}`);
        if (image.source) footerParts.push('🔗 Fuente original');
        if (footerParts.length) {
            embed.setFooter({ text: footerParts.join(' · ') });
            if (image.source) embed.setURL(image.source);
        }

        await interaction.editReply({ embeds: [embed] });
    },
};
