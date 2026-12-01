/**
 * utils/durationParser.js
 * Parser de duraciones para comandos de usuario (giveaways, recordatorios, etc.)
 *
 * Acepta valores compuestos y unidades en español o inglés:
 *   "90m"        → 5400
 *   "2h"         → 7200
 *   "1d 12h"     → 129600
 *   "3d2h15m"    → 267300
 *   "1semana"    → 604800
 *   "2horas"     → 7200
 *
 * @param {string} input - duración en texto
 * @returns {number|null} segundos totales, o null si es inválida
 */

// Duraciones aceptadas (unidad → segundos)
const UNITS = {
    s: 1,
    sec: 1,
    secs: 1,
    segundo: 1,
    segundos: 1,
    m: 60,
    min: 60,
    mins: 60,
    minuto: 60,
    minutos: 60,
    h: 3600,
    hr: 3600,
    hrs: 3600,
    hora: 3600,
    horas: 3600,
    d: 86400,
    dia: 86400,
    dias: 86400,
    día: 86400,
    días: 86400,
    w: 604800,
    semana: 604800,
    semanas: 604800,
};

/** Tope de duración aceptada: 30 días (en segundos) */
const MAX_DURATION_SECONDS = 30 * 86400;

function parseDuration(input) {
    if (!input || typeof input !== 'string') return null;
    const str = input.toLowerCase().trim().replace(/\s+/g, '');
    if (!str || !/^[\d]/.test(str)) return null; // debe empezar por dígito (rechaza negativos/basura)

    let total = 0;
    let matched = false;

    const regex = /(\d+)([a-záíúñ]+)/g;
    let match;
    let lastIndex = 0;
    while ((match = regex.exec(str)) !== null) {
        // Los tokens deben ser contiguos: rechaza basura pegada ("1d;rm", "3 dias!")
        if (match.index !== lastIndex) return null;
        const value = parseInt(match[1], 10);
        const unit = match[2];
        const seconds = UNITS[unit];
        if (!seconds || value <= 0) return null; // unidad desconocida o valor inválido
        total += value * seconds;
        matched = true;
        lastIndex = regex.lastIndex;
    }

    // Debe consumir el string completo y haber matcheado al menos un token
    if (!matched || lastIndex !== str.length) return null; // solo dígitos ("123") o restos sin unidad
    return total;
}

export default { parseDuration, UNITS, MAX_DURATION_SECONDS };
