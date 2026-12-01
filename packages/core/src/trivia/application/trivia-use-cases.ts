import type { UseCase } from '../../shared/application/use-case.js';
import type { IClock } from '../../shared/application/ports.js';
import type { AnswerOutcome, TriviaProvider, TriviaSessionStore } from '../domain/ports.js';
import { SESSION_TTL_MS, buildQuestion, type Difficulty, type TriviaQuestion } from '../domain/trivia.js';

export type TriviaError = 'NOT_FOUND' | 'UNAVAILABLE';
export type TriviaResult<T> = { ok: true; value: T } | { ok: false; error: TriviaError };

export class StartTriviaUseCase implements UseCase<
    { sessionId: string; difficulty: Difficulty | null },
    TriviaResult<{ question: TriviaQuestion; expiresAtMs: number }>
> {
    private readonly provider: TriviaProvider;
    private readonly sessions: TriviaSessionStore;
    private readonly clock: IClock;
    private readonly random: () => number;

    public constructor(provider: TriviaProvider, sessions: TriviaSessionStore, clock: IClock, random: () => number) {
        this.provider = provider;
        this.sessions = sessions;
        this.clock = clock;
        this.random = random;
    }

    public async execute(input: {
        sessionId: string;
        difficulty: Difficulty | null;
    }): Promise<TriviaResult<{ question: TriviaQuestion; expiresAtMs: number }>> {
        let raw;
        try {
            raw = await this.provider.fetchQuestion(input.difficulty);
        } catch {
            return { ok: false, error: 'UNAVAILABLE' };
        }
        if (!raw) return { ok: false, error: 'NOT_FOUND' };
        const question = buildQuestion(raw, this.random);
        const expiresAtMs = this.clock.now().getTime() + SESSION_TTL_MS;
        this.sessions.start(input.sessionId, question.correctIndex, expiresAtMs);
        return { ok: true, value: { question, expiresAtMs } };
    }
}

export class AnswerTriviaUseCase implements UseCase<
    { sessionId: string; userId: string; optionIndex: number },
    AnswerOutcome
> {
    private readonly sessions: TriviaSessionStore;
    private readonly clock: IClock;

    public constructor(sessions: TriviaSessionStore, clock: IClock) {
        this.sessions = sessions;
        this.clock = clock;
    }

    public async execute(input: { sessionId: string; userId: string; optionIndex: number }): Promise<AnswerOutcome> {
        return this.sessions.answer(input.sessionId, input.userId, input.optionIndex, this.clock.now().getTime());
    }
}

/** Cierra la sesión (al expirar) y devuelve la respuesta correcta para mostrarla. */
export class CloseTriviaUseCase implements UseCase<{ sessionId: string }, number | null> {
    private readonly sessions: TriviaSessionStore;

    public constructor(sessions: TriviaSessionStore) {
        this.sessions = sessions;
    }

    public async execute(input: { sessionId: string }): Promise<number | null> {
        return this.sessions.close(input.sessionId);
    }
}
