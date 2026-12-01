import type { AnswerOutcome, TriviaSessionStore } from '../domain/ports.js';

interface Session {
    correctIndex: number;
    expiresAtMs: number;
    answered: Set<string>;
    winnerId: string | null;
}

const MAX_SESSIONS = 5000;

export class MemoryTriviaSessionStore implements TriviaSessionStore {
    private readonly sessions = new Map<string, Session>();

    public start(sessionId: string, correctIndex: number, expiresAtMs: number): void {
        // Evita crecer sin límite si nunca se cierran: se descarta la más antigua.
        if (this.sessions.size >= MAX_SESSIONS) {
            const oldest = this.sessions.keys().next().value;
            if (oldest !== undefined) this.sessions.delete(oldest);
        }
        this.sessions.set(sessionId, { correctIndex, expiresAtMs, answered: new Set(), winnerId: null });
    }

    public answer(sessionId: string, userId: string, optionIndex: number, nowMs: number): AnswerOutcome {
        const session = this.sessions.get(sessionId);
        if (!session) return { status: 'not-found' };
        if (session.winnerId !== null) return { status: 'closed', correctIndex: session.correctIndex };
        if (nowMs >= session.expiresAtMs) return { status: 'expired', correctIndex: session.correctIndex };
        if (session.answered.has(userId)) return { status: 'already-answered' };
        session.answered.add(userId);
        if (optionIndex === session.correctIndex) {
            session.winnerId = userId;
            return { status: 'correct', correctIndex: session.correctIndex };
        }
        return { status: 'wrong' };
    }

    public close(sessionId: string): number | null {
        const session = this.sessions.get(sessionId);
        if (!session) return null;
        this.sessions.delete(sessionId);
        return session.correctIndex;
    }
}
