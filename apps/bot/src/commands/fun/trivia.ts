import { SlashCommandBuilder, type ChatInputCommandInteraction } from 'discord.js';
import { isDifficulty, resolveLocale } from '@split/core';
import { t } from '../../i18n/messages.js';
import triviaService, { buildTriviaMessage, newSessionId } from '../../services/triviaService.js';
import EmbedUtils from '../../utils/embeds.js';

export default {
    data: new SlashCommandBuilder()
        .setName('trivia')
        .setDescription('Pregunta de trivia (en inglés): el primero en acertar gana')
        .addStringOption((o) =>
            o
                .setName('dificultad')
                .setDescription('Dificultad (por defecto, aleatoria)')
                .addChoices(
                    { name: 'Fácil', value: 'easy' },
                    { name: 'Media', value: 'medium' },
                    { name: 'Difícil', value: 'hard' },
                ),
        ),

    category: 'Diversión',
    // Open Trivia DB limita a 1 petición cada 5 s por IP.
    cooldown: 6,

    async execute(interaction: ChatInputCommandInteraction) {
        await interaction.deferReply();
        const locale = resolveLocale(interaction.locale);
        const raw = interaction.options.getString('dificultad');
        const sessionId = newSessionId();
        const result = await triviaService.core.start.execute({
            sessionId,
            difficulty: raw && isDifficulty(raw) ? raw : null,
        });
        if (!result.ok) {
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed(
                        t(locale, 'common.error_title'),
                        t(locale, `trivia.err.${result.error}`),
                    ),
                ],
            });
        }
        const message = await interaction.editReply(buildTriviaMessage(sessionId, result.value.question, locale));
        triviaService.track(sessionId, result.value.question, locale, message);
        return message;
    },
};
