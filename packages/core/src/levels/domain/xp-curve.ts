/**
 * Curva de XP del sistema de niveles (fórmula Mee6-like), funciones puras.
 */

/** XP necesaria para pasar del nivel `level - 1` al nivel `level`. */
export function xpForLevel(level: number): number {
    if (level <= 0) return 0;
    return 5 * level * level + 50 * level + 100;
}

/** XP total acumulada necesaria para alcanzar el nivel dado (suma de tramos). */
export function totalXpForLevel(level: number): number {
    let total = 0;
    for (let l = 1; l <= level; l++) total += xpForLevel(l);
    return total;
}

/** Nivel que corresponde a una XP total acumulada. */
export function levelFromTotalXp(totalXp: number): number {
    let level = 0;
    while (totalXpForLevel(level + 1) <= totalXp) level++;
    return level;
}
