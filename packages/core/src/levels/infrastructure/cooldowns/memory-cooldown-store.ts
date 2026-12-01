/**
 * Cooldowns de XP en memoria. El umbral de limpieza (10 min) replica legacy:
 * con cooldowns configurados más largos, la entrada expira antes (deuda
 * conocida; subir el umbral cambia el ritmo de XP).
 */
import type { XpCooldownStore } from '../../domain/ports.js';

export class MemoryXpCooldownStore implements XpCooldownStore {
    private readonly marks = new Map<string, number>();
    private readonly sweepThresholdMs: number;

    public constructor(sweepThresholdMs = 10 * 60 * 1000) {
        this.sweepThresholdMs = sweepThresholdMs;
        const timer = setInterval(() => this.sweep(Date.now()), 5 * 60 * 1000);
        if (typeof timer.unref === 'function') timer.unref();
    }

    public checkAndMark(key: string, cooldownMs: number, now: number): boolean {
        const last = this.marks.get(key) ?? 0;
        if (now - last < cooldownMs) return false;
        this.marks.set(key, now);
        return true;
    }

    /** Pública para tests; el intervalo la llama cada 5 minutos. */
    public sweep(now: number): void {
        for (const [key, ts] of this.marks) {
            if (now - ts > this.sweepThresholdMs) this.marks.delete(key);
        }
    }
}
