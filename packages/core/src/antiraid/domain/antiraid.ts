/**
 * Reglas puras del antiraid: validación de configuración y detector de oleadas (ventana deslizante).
 */
export const ACTIONS = ['ALERT', 'TIMEOUT', 'KICK'] as const;
export type AntiRaidAction = (typeof ACTIONS)[number];

export const MIN_RAID_THRESHOLD = 2;
export const MAX_RAID_THRESHOLD = 50;
export const MIN_WINDOW_SECONDS = 3;
export const MAX_WINDOW_SECONDS = 120;
/** Tras detectar una oleada, las entradas siguientes se tratan como parte de ella durante este tiempo. */
export const RAID_MODE_MS = 5 * 60 * 1000;

export type AntiRaidConfigError = 'INVALID_THRESHOLD' | 'INVALID_WINDOW' | 'INVALID_ACTION';

export function isAction(value: string): value is AntiRaidAction {
    return (ACTIONS as readonly string[]).includes(value);
}

export function validateConfig(input: {
    joinThreshold?: number;
    windowSeconds?: number;
    action?: string;
}): AntiRaidConfigError | null {
    const { joinThreshold, windowSeconds, action } = input;
    if (
        joinThreshold !== undefined &&
        (!Number.isInteger(joinThreshold) || joinThreshold < MIN_RAID_THRESHOLD || joinThreshold > MAX_RAID_THRESHOLD)
    ) {
        return 'INVALID_THRESHOLD';
    }
    if (
        windowSeconds !== undefined &&
        (!Number.isInteger(windowSeconds) || windowSeconds < MIN_WINDOW_SECONDS || windowSeconds > MAX_WINDOW_SECONDS)
    ) {
        return 'INVALID_WINDOW';
    }
    if (action !== undefined && !isAction(action)) return 'INVALID_ACTION';
    return null;
}

export interface JoinVerdict {
    /** true si esta entrada forma parte de una oleada. */
    raid: boolean;
    /** true solo en la entrada que dispara la detección (para avisar una vez). */
    triggered: boolean;
    /** Usuarios a sancionar: los de la ventana al disparar; después, solo el recién llegado. */
    userIds: string[];
}

/**
 * Detector en memoria por servidor. Un servidor pertenece a un solo shard, así que no necesita
 * coordinación entre procesos.
 */
export class JoinTracker {
    private readonly joins = new Map<string, Array<{ userId: string; at: number }>>();
    private readonly raidUntil = new Map<string, number>();

    public record(
        guildId: string,
        userId: string,
        nowMs: number,
        threshold: number,
        windowSeconds: number,
    ): JoinVerdict {
        const windowMs = windowSeconds * 1000;
        const recent = (this.joins.get(guildId) ?? []).filter((j) => nowMs - j.at < windowMs && j.userId !== userId);
        recent.push({ userId, at: nowMs });
        this.joins.set(guildId, recent);

        const until = this.raidUntil.get(guildId) ?? 0;
        if (nowMs < until) return { raid: true, triggered: false, userIds: [userId] };

        if (recent.length >= threshold) {
            this.raidUntil.set(guildId, nowMs + RAID_MODE_MS);
            return { raid: true, triggered: true, userIds: recent.map((j) => j.userId) };
        }
        return { raid: false, triggered: false, userIds: [] };
    }

    /** Fin manual del modo oleada (p. ej. al desactivar o reconfigurar). */
    public reset(guildId: string): void {
        this.joins.delete(guildId);
        this.raidUntil.delete(guildId);
    }
}
