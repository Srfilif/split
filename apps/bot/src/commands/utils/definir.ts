import { SlashCommandBuilder, type ChatInputCommandInteraction } from 'discord.js';
import { resolveLocale } from '@split/core';
import { t } from '../../i18n/messages.js';
import utilityService from '../../services/utilityService.js';
import EmbedUtils from '../../utils/embeds.js';

export default {
    data: new SlashCommandBuilder()
        .setName('definir')
        .setDescription('Definición de una palabra en inglés')
        .addStringOption((o) =>
            o.setName('palabra').setDescription('Palabra en inglés').setRequired(true).setMaxLength(40),
        ),

    category: 'Utilidades',
    cooldown: 5,

    async execute(interaction: ChatInputCommandInteraction) {
        await interaction.deferReply();
        const locale = resolveLocale(interaction.locale);
        const result = await utilityService.core.define.execute({
            word: interaction.options.getString('palabra', true),
            // dictionaryapi.dev solo devuelve resultados en inglés (verificado: es → 404).
            language: 'en',
        });
        if (!result.ok) {
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed(t(locale, 'common.error_title'), t(locale, `util.err.${result.error}`)),
                ],
            });
        }
        const { word, phonetic, meanings } = result.value;
        const body = meanings
            .map((m) => `**${m.partOfSpeech}**\n${m.definitions.map((d, i) => `${i + 1}. ${d}`).join('\n')}`)
            .join('\n\n');
        return interaction.editReply({
            embeds: [
                EmbedUtils.createInfoEmbed(
                    `📖 ${t(locale, 'define.title', { word })}${phonetic ? ` ${phonetic}` : ''}`,
                    body.slice(0, 4000),
                ),
            ],
        });
    },
};
