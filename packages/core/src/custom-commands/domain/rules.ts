export const COMMAND_PREFIX = '!';
export const MAX_COMMANDS_PER_GUILD = 50;
export const MAX_RESPONSE_LENGTH = 2000;
const NAME_PATTERN = /^[a-z0-9_-]{1,32}$/;

/** Nombres que no se pueden usar para no pisar comandos nativos o confundir. */
const RESERVED = new Set(['help', 'ayuda', 'everyone', 'here']);

export type NameValidation = { ok: true; name: string } | { ok: false; error: 'INVALID_NAME' | 'RESERVED_NAME' };

export function normalizeName(raw: string): NameValidation {
    const name = raw.trim().toLowerCase().replace(/^!/, '');
    if (!NAME_PATTERN.test(name)) return { ok: false, error: 'INVALID_NAME' };
    if (RESERVED.has(name)) return { ok: false, error: 'RESERVED_NAME' };
    return { ok: true, name };
}

/** Extrae el nombre de comando de un mensaje (`!saludo hola` → `saludo`) o null si no es comando. */
export function extractTrigger(content: string): string | null {
    if (!content.startsWith(COMMAND_PREFIX)) return null;
    const word = content.slice(COMMAND_PREFIX.length).split(/\s+/, 1)[0]?.toLowerCase() ?? '';
    return NAME_PATTERN.test(word) ? word : null;
}

export interface RenderContext {
    user: string;
    username: string;
    server: string;
}

/** Sustituye {user}, {username} y {server}. Lo desconocido se deja tal cual. */
export function renderResponse(template: string, ctx: RenderContext): string {
    return template.replace(/\{(user|username|server)\}/g, (_, key: keyof RenderContext) => ctx[key]);
}
