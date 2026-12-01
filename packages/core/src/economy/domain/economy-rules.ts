/**
 * Reglas puras de economía: rachas, cooldowns y validaciones.
 * (Port fiel de economyService.js.)
 */

export const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export const STREAK_GRACE_MS = 12 * 60 * 60 * 1000;

export type DailyDecision =
    | { eligible: true; streak: number; amount: number; bonus: number }
    | { eligible: false; nextClaim: number };

export interface DailySettings {
    dailyBase: number;
    dailyStreakBonus: number;
    dailyMaxBonus: number;
}

/** Decide un reclamo diario: racha 1 de entrada; +1 si reclamó hace 24–36h. */
export function planDailyClaim(input: {
    lastDailyAt: Date | null;
    dailyStreak: number;
    settings: DailySettings;
    now: number;
}): DailyDecision {
    const { lastDailyAt, dailyStreak, settings, now } = input;
    if (lastDailyAt) {
        const elapsed = now - lastDailyAt.getTime();
        if (elapsed < DAILY_COOLDOWN_MS) {
            return { eligible: false, nextClaim: lastDailyAt.getTime() + DAILY_COOLDOWN_MS };
        }
        let streak = 1;
        if (elapsed <= DAILY_COOLDOWN_MS + STREAK_GRACE_MS) {
            streak = dailyStreak + 1;
        }
        const bonus = Math.min((streak - 1) * settings.dailyStreakBonus, settings.dailyMaxBonus);
        return { eligible: true, streak, amount: settings.dailyBase + bonus, bonus };
    }
    return { eligible: true, streak: 1, amount: settings.dailyBase, bonus: 0 };
}

export type WorkCooldown =
    | { ready: true }
    | { ready: false; nextWork: number };

/** Cooldown de trabajo según settings. */
export function checkWorkCooldown(lastWorkAt: Date | null, workCooldownSeconds: number, now: number): WorkCooldown {
    if (!lastWorkAt) return { ready: true };
    const cooldownMs = workCooldownSeconds * 1000;
    const elapsed = now - lastWorkAt.getTime();
    if (elapsed < cooldownMs) {
        return { ready: false, nextWork: lastWorkAt.getTime() + cooldownMs };
    }
    return { ready: true };
}

/** Tirada de trabajo uniforme en [min, max] (random inyectable). */
export function rollWorkPayment(min: number, max: number, random: () => number): number {
    return min + Math.floor(random() * (max - min + 1));
}

export function isValidAmount(amount: number): boolean {
    return Number.isInteger(amount) && amount > 0;
}

export function formatMoney(currencyEmoji: string, currencyName: string, amount: number): string {
    return `${currencyEmoji} **${amount.toLocaleString()} ${currencyName}**`;
}

export function formatTimeLeft(ms: number): string {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
}
