/**
 * Reglas puras de encuestas: validación, recuento y barra de progreso.
 */
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 5;
export const MAX_QUESTION_LENGTH = 200;
export const MAX_OPTION_LENGTH = 80;

export type PollValidationError = 'INVALID_QUESTION' | 'INVALID_OPTIONS';

export interface PollDraft {
    question: string;
    options: string[];
}

export function validatePollDraft(raw: {
    question: string;
    options: string[];
}): { ok: true; draft: PollDraft } | { ok: false; error: PollValidationError } {
    const question = raw.question.trim();
    if (!question || question.length > MAX_QUESTION_LENGTH) return { ok: false, error: 'INVALID_QUESTION' };
    const options = raw.options.map((o) => o.trim()).filter((o) => o.length > 0);
    const unique = new Set(options.map((o) => o.toLowerCase()));
    const valid =
        options.length >= MIN_OPTIONS &&
        options.length <= MAX_OPTIONS &&
        unique.size === options.length &&
        options.every((o) => o.length <= MAX_OPTION_LENGTH);
    return valid ? { ok: true, draft: { question, options } } : { ok: false, error: 'INVALID_OPTIONS' };
}

export interface OptionTally {
    index: number;
    label: string;
    votes: number;
    percent: number;
}

export interface PollTally {
    total: number;
    options: OptionTally[];
}

/** Cuenta votos por opción. Los índices fuera de rango se ignoran. */
export function tallyVotes(options: readonly string[], votedIndexes: readonly number[]): PollTally {
    const counts = options.map(() => 0);
    for (const index of votedIndexes) {
        if (Number.isInteger(index) && index >= 0 && index < counts.length) counts[index] = (counts[index] ?? 0) + 1;
    }
    const total = counts.reduce((a, b) => a + b, 0);
    return {
        total,
        options: options.map((label, index) => ({
            index,
            label,
            votes: counts[index] ?? 0,
            percent: total === 0 ? 0 : Math.round(((counts[index] ?? 0) / total) * 100),
        })),
    };
}

/** Barra de texto de ancho fijo: ████░░░░░░ */
export function progressBar(percent: number, width = 10): string {
    const clamped = Math.max(0, Math.min(100, percent));
    const filled = Math.round((clamped / 100) * width);
    return '█'.repeat(filled) + '░'.repeat(width - filled);
}

export function buildPollCustomId(pollId: number, optionIndex: number): string {
    return `poll:${pollId}:${optionIndex}`;
}

export function parsePollCustomId(customId: string): { pollId: number; optionIndex: number } | null {
    const match = /^poll:(\d+):(\d)$/.exec(customId);
    return match ? { pollId: Number(match[1]), optionIndex: Number(match[2]) } : null;
}
