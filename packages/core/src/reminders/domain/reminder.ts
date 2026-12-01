/**
 * Reglas puras de recordatorios.
 */
export const MIN_DELAY_SECONDS = 10;
export const MAX_DELAY_SECONDS = 365 * 24 * 3600;
export const MAX_MESSAGE_LENGTH = 500;
export const MAX_PENDING_PER_USER = 25;

export type ReminderValidationError = 'INVALID_DELAY' | 'INVALID_MESSAGE';

export function validateReminder(input: {
    delaySeconds: number;
    message: string;
}): { ok: true; message: string } | { ok: false; error: ReminderValidationError } {
    const delay = input.delaySeconds;
    if (!Number.isFinite(delay) || delay < MIN_DELAY_SECONDS || delay > MAX_DELAY_SECONDS) {
        return { ok: false, error: 'INVALID_DELAY' };
    }
    const message = input.message.trim();
    if (!message || message.length > MAX_MESSAGE_LENGTH) return { ok: false, error: 'INVALID_MESSAGE' };
    return { ok: true, message };
}

export function computeDueAt(now: Date, delaySeconds: number): Date {
    return new Date(now.getTime() + delaySeconds * 1000);
}
