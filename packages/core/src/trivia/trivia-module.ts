/**
 * Raíz de composición del contexto de trivia.
 */
import type { IClock } from '../shared/application/ports.js';
import { SystemClock } from '../shared/infrastructure/clock.js';
import type { FetchLike } from '../utilities/infrastructure/http/http-providers.js';
import { AnswerTriviaUseCase, CloseTriviaUseCase, StartTriviaUseCase } from './application/trivia-use-cases.js';
import { MemoryTriviaSessionStore } from './infrastructure/memory-session-store.js';
import { OpenTriviaDbProvider } from './infrastructure/opentdb-provider.js';

export function createTriviaModule(deps: { fetch: FetchLike; clock?: IClock; random?: () => number }) {
    const clock = deps.clock ?? new SystemClock();
    const sessions = new MemoryTriviaSessionStore();
    return {
        start: new StartTriviaUseCase(
            new OpenTriviaDbProvider(deps.fetch),
            sessions,
            clock,
            deps.random ?? Math.random,
        ),
        answer: new AnswerTriviaUseCase(sessions, clock),
        close: new CloseTriviaUseCase(sessions),
    };
}

export type TriviaModule = ReturnType<typeof createTriviaModule>;
