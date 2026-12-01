/**
 * Fachada de trivia: reglas en @split/core; render, botones y revelado en Discord aquí.
 */
import { randomUUID } from 'node:crypto';
import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder,
    type ButtonInteraction,
    type Message,
} from 'discord.js';
import { SESSION_TTL_MS, buildTriviaCustomId, createTriviaModule, parseTriviaCustomId } from '@split/core';
import type { FetchLike, TriviaQuestion } from '@split/core';
import { t, type Locale } from '../i18n/messages.js';

let mod: ReturnType<typeof createTriviaModule> | null = null;

function ctx() {
    if (!mod) mod = createTriviaModule({ fetch: fetch as unknown as FetchLike });
    return mod;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const COLORS = { easy: 0x57f287, medium: 0xfee75c, hard: 0xed4245 } as const;

export function newSessionId(): string {
    return randomUUID().slice(0, 12);
}

export function buildTriviaMessage(
    sessionId: string,
    question: TriviaQuestion,
    locale: Locale,
    state: { revealIndex?: number; winnerId?: string | null; expired?: boolean } = {},
) {
    const revealed = state.revealIndex !== undefined;
    const lines = question.options.map((option, i) => {
        const mark = revealed ? (i === state.revealIndex ? '✅' : '▫️') : '▫️';
        return `${mark} **${LETTERS[i]}.** ${option}`;
    });
    const footer = revealed
        ? state.winnerId
            ? t(locale, 'trivia.winner', { user: state.winnerId })
            : t(locale, 'trivia.nobody')
        : t(locale, 'trivia.hint', { seconds: SESSION_TTL_MS / 1000 });
    const embed = new EmbedBuilder()
        .setTitle(`🧠 ${question.question}`)
        .setDescription(`${lines.join('\n')}\n\n${footer}`)
        .setColor(COLORS[question.difficulty])
        .setFooter({ text: `${question.category} · ${t(locale, `trivia.difficulty.${question.difficulty}`)}` });
    const row = new ActionRowBuilder<ButtonBuilder>();
    question.options.forEach((_, i) =>
        row.addComponents(
            new ButtonBuilder()
                .setCustomId(buildTriviaCustomId(sessionId, i))
                .setLabel(LETTERS[i] ?? String(i + 1))
                .setStyle(revealed && i === state.revealIndex ? ButtonStyle.Success : ButtonStyle.Secondary)
                .setDisabled(revealed),
        ),
    );
    return { embeds: [embed], components: [row] };
}

class TriviaService {
    /** Preguntas vivas por sesión, para repintar al ganar o expirar (en memoria, como las sesiones). */
    private readonly live = new Map<
        string,
        { question: TriviaQuestion; locale: Locale; message: Message | null; finished: boolean }
    >();

    /** Inyecta un módulo alternativo (tests). */
    useModule(custom: ReturnType<typeof createTriviaModule> | null) {
        mod = custom;
        this.live.clear();
    }

    get core() {
        return ctx();
    }

    track(sessionId: string, question: TriviaQuestion, locale: Locale, message: Message | null) {
        this.live.set(sessionId, { question, locale, message, finished: false });
        const timer = setTimeout(() => void this.expire(sessionId), SESSION_TTL_MS);
        timer.unref();
    }

    /** Al expirar: revela la respuesta si nadie acertó. */
    async expire(sessionId: string) {
        const entry = this.live.get(sessionId);
        const correct = await ctx().close.execute({ sessionId });
        this.live.delete(sessionId);
        // Si ya hubo ganador, el mensaje ya muestra el resultado: no se sobrescribe.
        if (!entry || correct === null || entry.finished) return;
        await entry.message
            ?.edit(
                buildTriviaMessage(sessionId, entry.question, entry.locale, { revealIndex: correct, winnerId: null }),
            )
            .catch(() => {});
    }

    async handleButton(interaction: ButtonInteraction): Promise<boolean> {
        const ref = parseTriviaCustomId(interaction.customId);
        if (!ref) return false;
        const entry = this.live.get(ref.sessionId);
        const locale = entry?.locale ?? 'es';
        const outcome = await ctx().answer.execute({
            sessionId: ref.sessionId,
            userId: interaction.user.id,
            optionIndex: ref.optionIndex,
        });

        if (outcome.status === 'correct' && entry) {
            // La entrada se conserva (marcada) hasta que expire, para responder en el idioma correcto.
            entry.finished = true;
            await interaction.update(
                buildTriviaMessage(ref.sessionId, entry.question, locale, {
                    revealIndex: outcome.correctIndex,
                    winnerId: `<@${interaction.user.id}>`,
                }),
            );
            return true;
        }
        const key = {
            wrong: 'trivia.wrong',
            'already-answered': 'trivia.already',
            closed: 'trivia.closed',
            expired: 'trivia.expired',
            'not-found': 'trivia.expired',
            correct: 'trivia.closed',
        }[outcome.status];
        await interaction.reply({ content: t(locale, key), flags: 64 });
        return true;
    }
}

export default new TriviaService();
