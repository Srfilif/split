/**
 * utils/xpCurve.js
 * Curva de XP del sistema de niveles (fórmula Mee6-like), extraída como
 * funciones puras para poder testearlas en aislamiento.
 *
 * El servicio (levelService) delega en estas funciones; cualquier otra
 * parte del código que necesite calcular niveles debería usarlas directamente.
 */

/**
 * XP necesaria para pasar del nivel `level - 1` al nivel `level`.
 * Fórmula: 5 * level² + 50 * level + 100
 * @param {number} level
 * @returns {number}
 */
function xpForLevel(level) {
    if (level <= 0) return 0;
    return 5 * level * level + 50 * level + 100;
}

/**
 * XP total acumulada necesaria para alcanzar el nivel dado (suma de tramos).
 * @param {number} level
 * @returns {number}
 */
function totalXpForLevel(level) {
    let total = 0;
    for (let l = 1; l <= level; l++) total += xpForLevel(l);
    return total;
}

/**
 * Nivel que corresponde a una XP total acumulada.
 * @param {number} totalXp
 * @returns {number}
 */
function levelFromTotalXp(totalXp) {
    let level = 0;
    while (totalXpForLevel(level + 1) <= totalXp) level++;
    return level;
}

module.exports = { xpForLevel, totalXpForLevel, levelFromTotalXp };
