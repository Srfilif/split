/**
 * Reglas puras de giveaways: sorteo justo y cotas de duración.
 */
export const GIVEAWAY_MIN_DURATION_SECONDS = 10;
export const GIVEAWAY_MAX_DURATION_SECONDS = 30 * 86400;

/** Sorteo sin reemplazo sobre participantes únicos (random inyectable). */
export function drawWinners(participants: string[], count: number, random: () => number = Math.random): string[] {
    const pool = [...new Set(participants)];
    const winners: string[] = [];
    while (winners.length < count && pool.length > 0) {
        const index = Math.floor(random() * pool.length);
        const winner = pool.splice(index, 1)[0];
        if (winner !== undefined) winners.push(winner);
    }
    return winners;
}
