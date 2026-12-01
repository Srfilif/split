/**
 * Detección pura de AutoMod (sin Discord): invites, links, palabras,
 * menciones y emojis. Migrado tal cual desde automodService.js.
 */

/** Regex de invitaciones de Discord (discord.gg/, discord.com/invite/, dsc.gg, etc.) */
const INVITE_REGEX = /(?:discord\.gg|discord(?:app)?\.com\/invite|dsc\.gg|invite\.gg)\/([\w-]+)/gi;

/** Detecta URLs (http/https y www) */
const LINK_REGEX = /(?:https?:\/\/|www\.)[^\s<]+/gi;

/**
 * Comprueba si un texto es una URL válida (para whitelist de links).
 */
export function isUrl(text: string): boolean {
    try {
        const url = new RegExp(/^https?:\/\//i).test(text) ? new URL(text) : new URL(`https://${text}`);
        return url.hostname.length > 3;
    } catch {
        return false;
    }
}

/**
 * Extrae el hostname de una URL o devuelve null.
 */
function getHostname(text: string): string | null {
    try {
        const url = new RegExp(/^https?:\/\//i).test(text) ? new URL(text) : new URL(`https://${text}`);
        return url.hostname.toLowerCase().replace(/^www\./, '');
    } catch {
        return null;
    }
}

/**
 * Normaliza texto para detectar evasiones: acentos → letras, leetspeak básico → letras,
 * y elimina caracteres repetidos de relleno (waaarn → warn).
 */
export function normalizeText(text: string): string {
    return text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') // acentos
        .replace(/0/g, 'o')
        .replace(/1/g, 'i')
        .replace(/3/g, 'e')
        .replace(/4/g, 'a')
        .replace(/5/g, 's')
        .replace(/7/g, 't')
        .replace(/@/g, 'a')
        .replace(/\$/g, 's')
        .replace(/(.)\1{2,}/g, '$1'); // waaarn → warn, holaaa → hola
}

/**
 * Detecta invitaciones de Discord en el texto.
 */
export function detectInvite(
    content: string,
    whitelistGuildIds: string[] = [],
): { code: string; whitelisted: boolean | null } | null {
    INVITE_REGEX.lastIndex = 0;
    const match = INVITE_REGEX.exec(content);
    if (!match) return null;
    const code = match[1] as string;
    // Si toda invite whitelisteada es válida y el código pertenece a un guild permitido,
    // el llamador (con cache de códigos) decide; aquí solo reportamos el código.
    if (whitelistGuildIds.length > 0) {
        return { code, whitelisted: null }; // el servicio resuelve el guild del código
    }
    return { code, whitelisted: false };
}

/**
 * Detecta links que NO estén whitelisteado su dominio.
 */
export function detectLink(content: string, whitelistDomains: string[] = []): { url: string; hostname: string } | null {
    LINK_REGEX.lastIndex = 0;
    const matches = content.match(LINK_REGEX);
    if (!matches) return null;

    for (const raw of matches) {
        const hostname = getHostname(raw);
        if (!hostname) continue;

        const allowed = whitelistDomains.some((d) => {
            const domain = d.toLowerCase().replace(/^www\./, '');
            return hostname === domain || hostname.endsWith(`.${domain}`);
        });
        if (!allowed) return { url: raw, hostname };
    }
    return null; // todos los links están permitidos
}

/**
 * Detecta palabras baneadas (con normalización anti-evasión).
 * @returns la palabra detectada o null
 */
export function detectWord(content: string, bannedWords: string[] = [], whitelistWords: string[] = []): string | null {
    if (bannedWords.length === 0) return null;
    const normalized = normalizeText(content);
    const normalizedWhitelist = whitelistWords.map((w) => normalizeText(w));

    for (const word of bannedWords) {
        const w = normalizeText(word);
        if (!w) continue;
        // Whitelist tiene prioridad (ej. "clase" baneada pero "clase de matemáticas" no... simplificado)
        if (normalizedWhitelist.some((allowed) => allowed === w)) continue;
        if (normalized.includes(w)) return word;
    }
    return null;
}

/**
 * Cuenta menciones de usuarios y roles en el contenido.
 */
export function countMentions(content: string): number {
    const userMentions = content.match(/<@!?(\d+)>/g) ?? [];
    const roleMentions = content.match(/<@&(\d+)>/g) ?? [];
    return userMentions.length + roleMentions.length;
}

/**
 * Cuenta emojis custom y unicode en el contenido.
 */
export function countEmojis(content: string): number {
    const custom = content.match(/<a?:\w+:\d+>/g) ?? [];
    const unicode = content.match(/\p{Extended_Pictographic}/gu) ?? [];
    return custom.length + unicode.length;
}
