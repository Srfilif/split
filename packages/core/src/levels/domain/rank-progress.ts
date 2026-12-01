/**
 * Progreso hacia el siguiente nivel (port fiel de getRankData).
 */
import { totalXpForLevel } from './xp-curve.js';

export interface RankProgress {
    progress: number;
    xpForNext: number;
    messagesToNext: number;
}

export function computeRankProgress(xp: number, level: number): RankProgress {
    const totalForCurrent = totalXpForLevel(level);
    const totalForNext = totalXpForLevel(level + 1);
    const needed = totalForNext - totalForCurrent;
    const progress = Math.max(0, Math.min(100, ((xp - totalForCurrent) / needed) * 100));
    return {
        progress: Math.round(progress),
        xpForNext: totalForNext,
        messagesToNext: Math.max(1, Math.ceil((totalForNext - xp) / 15)),
    };
}
