/**
 * Open Trivia DB (sin clave). Límite oficial: 1 petición cada 5 s por IP → code 5 / HTTP 429.
 */
import type { FetchLike } from '../../utilities/infrastructure/http/http-providers.js';
import type { TriviaProvider } from '../domain/ports.js';
import { isDifficulty, type Difficulty, type RawTriviaQuestion } from '../domain/trivia.js';

type Json = Record<string, unknown>;
const obj = (value: unknown): Json => (typeof value === 'object' && value !== null ? (value as Json) : {});

/** Las respuestas llegan con encode=url3986. */
function decode(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    try {
        return decodeURIComponent(value);
    } catch {
        return null;
    }
}

export class OpenTriviaDbProvider implements TriviaProvider {
    private readonly fetchImpl: FetchLike;

    public constructor(fetchImpl: FetchLike) {
        this.fetchImpl = fetchImpl;
    }

    public async fetchQuestion(difficulty: Difficulty | null): Promise<RawTriviaQuestion | null> {
        const params = `amount=1&type=multiple&encode=url3986${difficulty ? `&difficulty=${difficulty}` : ''}`;
        const res = await this.fetchImpl(`https://opentdb.com/api.php?${params}`, {
            signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status} en opentdb.com`);
        const body = obj(await res.json());
        const code = body.response_code;
        if (code === 5) throw new Error('Límite de uso de Open Trivia DB');
        if (code !== 0) return null;

        const first = obj(Array.isArray(body.results) ? body.results[0] : null);
        const question = decode(first.question);
        const correctAnswer = decode(first.correct_answer);
        const category = decode(first.category);
        const incorrect = (Array.isArray(first.incorrect_answers) ? first.incorrect_answers : [])
            .map(decode)
            .filter((a): a is string => a !== null);
        const level =
            typeof first.difficulty === 'string' && isDifficulty(first.difficulty) ? first.difficulty : 'medium';
        if (!question || !correctAnswer || !category || incorrect.length < 1) return null;
        return { category, difficulty: level, question, correctAnswer, incorrectAnswers: incorrect };
    }
}
