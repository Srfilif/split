/**
 * Reglas puras de verificación: antigüedad de cuenta, respuestas, códigos captcha e intentos.
 */
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Días enteros de antigüedad de la cuenta de Discord. */
export function accountAgeDays(createdAt: Date, now: Date): number {
    return Math.max(0, Math.floor((now.getTime() - createdAt.getTime()) / MS_PER_DAY));
}

/** Días que faltan para cumplir la antigüedad mínima (0 = ya cumple o no hay mínimo). */
export function daysUntilEligible(createdAt: Date, minDays: number, now: Date): number {
    if (minDays <= 0) return 0;
    const remaining = minDays * MS_PER_DAY - (now.getTime() - createdAt.getTime());
    return remaining <= 0 ? 0 : Math.ceil(remaining / MS_PER_DAY);
}

/** Minúsculas, sin tildes ni signos y con espacios colapsados: "  ¡Hola, Mundo! " == "hola mundo". */
export function normalizeAnswer(value: string): string {
    return value
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^\p{L}\p{N}\s]/gu, '')
        .replace(/\s+/g, ' ')
        .trim();
}

export function matchesAnswer(input: string, accepted: readonly string[]): boolean {
    const given = normalizeAnswer(input);
    if (given === '') return false;
    return accepted.some((answer) => normalizeAnswer(answer) === given);
}

/** Sin caracteres ambiguos (0/O, 1/I/L) para que el captcha se pueda leer. */
const CAPTCHA_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateCaptchaCode(length = 5, random: () => number = Math.random): string {
    let code = '';
    for (let i = 0; i < length; i++) code += CAPTCHA_ALPHABET[Math.floor(random() * CAPTCHA_ALPHABET.length)];
    return code;
}

export interface Challenge {
    code: string;
    attempts: number;
    expiresAt: number;
}

export type AttemptResult =
    { ok: true } | { ok: false; reason: 'NO_CHALLENGE' | 'EXPIRED' | 'WRONG' | 'LOCKED'; attemptsLeft: number };

/**
 * Retos activos por usuario con caducidad y límite de intentos (en memoria: un reinicio los invalida y el usuario pide otro).
 * Tras agotar los intentos el usuario queda bloqueado hasta que caduque el reto.
 */
export class ChallengeTracker {
    private readonly challenges = new Map<string, Challenge>();

    private readonly ttlMs: number;
    private readonly now: () => number;

    public constructor(ttlMs = 5 * 60 * 1000, now: () => number = Date.now) {
        this.ttlMs = ttlMs;
        this.now = now;
    }

    public create(key: string, code: string): void {
        this.challenges.set(key, { code, attempts: 0, expiresAt: this.now() + this.ttlMs });
    }

    /** Reto activo (no caducado) o null. */
    public peek(key: string): Challenge | null {
        const challenge = this.challenges.get(key);
        return challenge && challenge.expiresAt > this.now() ? challenge : null;
    }

    public has(key: string): boolean {
        const challenge = this.challenges.get(key);
        return challenge !== undefined && challenge.expiresAt > this.now();
    }

    public attempt(
        key: string,
        given: string,
        maxAttempts: number,
        compare: (given: string, expected: string) => boolean,
    ): AttemptResult {
        const challenge = this.challenges.get(key);
        if (!challenge) return { ok: false, reason: 'NO_CHALLENGE', attemptsLeft: 0 };
        if (challenge.expiresAt <= this.now()) {
            this.challenges.delete(key);
            return { ok: false, reason: 'EXPIRED', attemptsLeft: 0 };
        }
        if (challenge.attempts >= maxAttempts) return { ok: false, reason: 'LOCKED', attemptsLeft: 0 };
        if (compare(given, challenge.code)) {
            this.challenges.delete(key);
            return { ok: true };
        }
        challenge.attempts += 1;
        return {
            ok: false,
            reason: challenge.attempts >= maxAttempts ? 'LOCKED' : 'WRONG',
            attemptsLeft: Math.max(0, maxAttempts - challenge.attempts),
        };
    }

    public clear(key: string): void {
        this.challenges.delete(key);
    }
}
