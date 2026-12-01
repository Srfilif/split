/**
 * Reglas puras de la trivia: barajado determinista (con RNG inyectado) y sesiones de respuesta.
 */
export type Difficulty = 'easy' | 'medium' | 'hard';
export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];
export const SESSION_TTL_MS = 30_000;

export interface RawTriviaQuestion {
    category: string;
    difficulty: Difficulty;
    question: string;
    correctAnswer: string;
    incorrectAnswers: string[];
}

export interface TriviaQuestion {
    category: string;
    difficulty: Difficulty;
    question: string;
    /** Opciones ya barajadas. */
    options: string[];
    correctIndex: number;
}

/** Fisher-Yates con RNG inyectable (0 ≤ r < 1). */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
    }
    return copy;
}

export function buildQuestion(raw: RawTriviaQuestion, random: () => number): TriviaQuestion {
    const options = shuffle([raw.correctAnswer, ...raw.incorrectAnswers], random);
    return {
        category: raw.category,
        difficulty: raw.difficulty,
        question: raw.question,
        options,
        correctIndex: options.indexOf(raw.correctAnswer),
    };
}

export function isDifficulty(value: string): value is Difficulty {
    return (DIFFICULTIES as readonly string[]).includes(value);
}

export function buildTriviaCustomId(sessionId: string, optionIndex: number): string {
    return `trivia:${sessionId}:${optionIndex}`;
}

export function parseTriviaCustomId(customId: string): { sessionId: string; optionIndex: number } | null {
    const match = /^trivia:([A-Za-z0-9-]{4,40}):(\d)$/.exec(customId);
    return match ? { sessionId: match[1] as string, optionIndex: Number(match[2]) } : null;
}
