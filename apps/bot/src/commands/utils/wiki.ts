import { EmbedBuilder, SlashCommandBuilder, type ChatInputCommandInteraction } from 'discord.js';
import { resolveLocale, truncateUtilityText } from '@split/core';
import { t } from '../../i18n/messages.js';
import utilityService from '../../services/utilityService.js';
import EmbedUtils from '../../utils/embeds.js';

export default {
    data: new SlashCommandBuilder()
        .setName('wiki')
        .setDescription('Resumen de un artículo de Wikipedia')
        .addStringOption((o) => o.setName('tema').setDescription('Tema').setRequired(true).setMaxLength(100))
        .addStringOption((o) =>
            o
                .setName('idioma')
                .setDescription('Idioma de Wikipedia (por defecto, el del servidor)')
                .addChoices({ name: 'Español', value: 'es' }, { name: 'English', value: 'en' }),
        ),

    category: 'Utilidades',
    cooldown: 5,

    async execute(interaction: ChatInputCommandInteraction) {
        await interaction.deferReply();
        const locale = resolveLocale(interaction.locale);
        const result = await utilityService.core.wiki.execute({
            query: interaction.options.getString('tema', true),
            language: interaction.options.getString('idioma') ?? locale,
        });
        if (!result.ok) {
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed(t(locale, 'common.error_title'), t(locale, `util.err.${result.error}`)),
                ],
            });
        }
        const page = result.value;
        const embed = new EmbedBuilder()
            .setTitle(`📚 ${t(locale, 'wiki.title', { title: page.title })}`)
            .setURL(page.url)
            .setDescription(truncateUtilityText(page.extract, 1500))
            .setColor(0x7c5cff)
            .setFooter({ text: 'Wikipedia' });
        if (page.thumbnailUrl) embed.setThumbnail(page.thumbnailUrl);
        return interaction.editReply({ embeds: [embed] });
    },
};
