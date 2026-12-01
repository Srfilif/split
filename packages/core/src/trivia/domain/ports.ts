import type { Difficulty, RawTriviaQuestion } from './trivia.js';

export interface TriviaProvider {
    /** Una pregunta nueva, o null si el proveedor no tiene resultados. Lanza ante fallos de red o límite de uso. */
    fetchQuestion(difficulty: Difficulty | null): Promise<RawTriviaQuestion | null>;
}

export type AnswerOutcome =
    | { status: 'correct'; correctIndex: number }
    | { status: 'wrong' }
    | { status: 'already-answered' }
    | { status: 'closed'; correctIndex: number }
    | { status: 'expired'; correctIndex: number }
    | { status: 'not-found' };

/** Sesiones de trivia activas (efímeras: no sobreviven a un reinicio). */
export interface TriviaSessionStore {
    start(sessionId: string, correctIndex: number, expiresAtMs: number): void;
    answer(sessionId: string, userId: string, optionIndex: number, nowMs: number): AnswerOutcome;
    /** Cierra la sesión y devuelve el índice correcto (para revelar al expirar). */
    close(sessionId: string): number | null;
}
