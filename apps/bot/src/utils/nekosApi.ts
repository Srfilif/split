/**
 * utils/nekosApi.js
 * Cliente para Nekos API v4 (https://nekosapi.com) usando axios.
 *
 * ⚠️ DOBLE FILTRO SFW: el parámetro `rating=safe` de la API NO es fiable
 * (se han visto imágenes con tags NSFW servidas como "safe"). Por eso se
 * aplica además una blocklist client-side de tags — una imagen solo se
 * considera segura si pasa ambas comprobaciones.
 *
 * Nota: la v1 de la API (getCategories de la doc antigua) está caída (HTTP 400/500),
 * por lo que trabajamos con la v4 basada en tags.
 */

import axios from 'axios';
import Logger from './logger.js';

const BASE_URL = 'https://api.nekosapi.com/v4';

/** Tags explícitos que se rechazan siempre, venga lo que diga `rating` */
const NSFW_TAGS = new Set([
    'exposed_girl_breasts',
    'exposed_anus',
    'pussy',
    'dick',
    'anal',
    'futanari',
    'masturbating',
    'threesome',
    'loli',
]);

/** Límite de candidatos a pedir por intento (la API devuelve hasta este número) */
const CANDIDATES = 10;

/**
 * Determina si una imagen de la API es segura para canales generales.
 * @param {object} item - imagen cruda de la API
 * @returns {boolean}
 */
function isSafeImage(item) {
    if (!item || typeof item.url !== 'string') return false;
    if (item.rating && item.rating !== 'safe') return false;

    const tags = (item.tags ?? []).map((t) => String(t).toLowerCase());
    return !tags.some((t) => NSFW_TAGS.has(t));
}

/**
 * Devuelve la primera imagen segura de una lista de candidatos (o null).
 * @param {Array<object>} items
 * @returns {object|null}
 */
function pickSafeImage(items) {
    if (!Array.isArray(items)) return null;
    return items.find(isSafeImage) ?? null;
}

/**
 * Convierte el color dominante [r, g, b] de la API a un int para embeds.
 * @param {number[]|undefined} rgb
 * @param {number} fallback - color por defecto si no hay dato
 * @returns {number}
 */
function dominantColorToInt(rgb, fallback = 0xe91e63) {
    if (!Array.isArray(rgb) || rgb.length !== 3) return fallback;
    const [r, g, b] = rgb.map((c) => Math.max(0, Math.min(255, Math.round(c))));
    return (r << 16) + (g << 8) + b;
}

/**
 * Normaliza la imagen cruda de la API al formato que consumen los comandos.
 * @param {object} item
 * @returns {{url: string, tags: string[], artist: string|null, source: string|null, color: number}}
 */
function mapImage(item) {
    return {
        url: item.url,
        tags: (item.tags ?? []).map((t) => String(t)),
        artist: item.artist_name ?? null,
        source: item.source_url ?? null,
        color: dominantColorToInt(item.color_dominant),
    };
}

/**
 * Obtiene una imagen aleatoria SFW de Nekos API v4.
 * Reintenta con una petición nueva si todos los candidatos del primer intento
 * se rechazan por el filtro (hasta `retries` veces).
 *
 * @param {string[]} tagNames - nombres de tags (ej. ['Catgirl']); vacío = cualquiera
 * @param {object} [opts]
 * @param {number} [opts.retries=1] - reintentos adicionales si no hay candidato seguro
 * @param {number} [opts.timeout=15000]
 * @returns {Promise<{url, tags, artist, source, color}|null>} null si no se encontró nada seguro
 */
async function fetchSafeImage(tagNames: string[] = [], { retries = 1, timeout = 15000 } = {}) {
    // IDs de tag de la v4 (https://nekosapi.com — enum del wrapper oficial)
    const TAG_IDS = {
        Illustration: 1,
        Girl: 2,
        Kemonomimi: 6,
        Catgirl: 8,
        Maid: 19,
        'Bunny girl': 34,
        Usagimimi: 36,
        Kissing: 48,
        Boy: 52,
    };

    const params: Record<string, unknown> = { rating: 'safe', limit: CANDIDATES };
    const ids = tagNames.map((t) => TAG_IDS[t]).filter(Boolean);
    // axios serializa arrays como parámetros repetidos: ?tag=8&tag=19
    if (ids.length > 0) params.tag = ids;
    if (ids.length < tagNames.length) {
        Logger.warn?.(`[nekosApi] Tags desconocidos ignorados: ${tagNames.filter((t) => !TAG_IDS[t]).join(', ')}`);
    }

    for (let attempt = 0; attempt <= retries; attempt++) {
        try {
            const res = await axios.get(`${BASE_URL}/images/random`, {
                params,
                responseType: 'json',
                timeout,
            });
            const items = Array.isArray(res.data) ? res.data : (res.data?.items ?? []);
            const safe = pickSafeImage(items);
            if (safe) return mapImage(safe);
        } catch (_err) {
            // Red / 5xx: se reintenta; si agota, devuelve null
        }
    }
    return null;
}

export default {
    fetchSafeImage,
    isSafeImage,
    pickSafeImage,
    dominantColorToInt,
    mapImage,
    NSFW_TAGS,
    BASE_URL,
};
