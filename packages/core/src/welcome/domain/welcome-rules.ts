/**
 * Reglas puras de bienvenidas: validaciones de comandos.
 */
export type MessageValidation = { valid: true } | { valid: false; error: 'TOO_SHORT' | 'TOO_LONG' };

export function validateWelcomeMessage(text: string): MessageValidation {
    if (text.length < 3) return { valid: false, error: 'TOO_SHORT' };
    if (text.length > 2000) return { valid: false, error: 'TOO_LONG' };
    return { valid: true };
}

export function isValidHexColor(color: string): boolean {
    return /^#([0-9A-F]{3}){1,2}$/i.test(color);
}

export function isValidImageUrl(url: string): boolean {
    return /^https?:\/\/.+/i.test(url);
}

export interface StyleInput {
    titulo: string | null;
    imagen: string | null;
    miniatura: string | null;
    pie: string | null;
}

export interface StylePatch {
    embedTitle?: string | null;
    embedImageUrl?: string | null;
    embedThumbnailUrl?: string | null;
    embedFooter?: string | null;
}

export type StylePatchResult =
    | { ok: true; patch: StylePatch }
    | { ok: false; error: 'EMPTY' | 'BAD_URL' };

/** Mapea opciones de estilo; 'quitar' limpia el campo. */
export function mapStylePatch(input: StyleInput): StylePatchResult {
    const patch: StylePatch = {};
    if (input.titulo !== null) patch.embedTitle = input.titulo === 'quitar' ? null : input.titulo;
    if (input.imagen !== null) patch.embedImageUrl = input.imagen === 'quitar' ? null : input.imagen;
    if (input.miniatura !== null) patch.embedThumbnailUrl = input.miniatura === 'quitar' ? null : input.miniatura;
    if (input.pie !== null) patch.embedFooter = input.pie === 'quitar' ? null : input.pie;
    if (Object.keys(patch).length === 0) return { ok: false, error: 'EMPTY' };
    for (const key of ['embedImageUrl', 'embedThumbnailUrl'] as const) {
        const value = patch[key];
        if (value && !isValidImageUrl(value)) return { ok: false, error: 'BAD_URL' };
    }
    return { ok: true, patch };
}

export interface AutoroleCheckInput {
    isEveryone: boolean;
    isManaged: boolean;
    rolePosition: number;
    botHighestPosition: number;
}

export type AutoroleCheckResult = { ok: true } | { ok: false; error: 'EVERYONE' | 'MANAGED' | 'TOO_HIGH' };

export function validateAutorole(input: AutoroleCheckInput): AutoroleCheckResult {
    if (input.isEveryone) return { ok: false, error: 'EVERYONE' };
    if (input.isManaged) return { ok: false, error: 'MANAGED' };
    if (input.rolePosition >= input.botHighestPosition) return { ok: false, error: 'TOO_HIGH' };
    return { ok: true };
}
