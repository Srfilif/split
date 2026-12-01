/**
 * Reglas puras del starboard: umbral y decisión de qué hacer ante un cambio de estrellas.
 */
export const MIN_THRESHOLD = 1;
export const MAX_THRESHOLD = 25;
export const DEFAULT_THRESHOLD = 3;
export const STAR_EMOJI = '⭐';

export function isValidThreshold(value: number): boolean {
    return Number.isInteger(value) && value >= MIN_THRESHOLD && value <= MAX_THRESHOLD;
}

export type StarAction =
    /** Publicar por primera vez en el starboard. */
    | { kind: 'post'; count: number }
    /** Ya publicado: actualizar el contador. */
    | { kind: 'update'; count: number }
    /** Ya publicado y bajó del umbral: retirar del starboard. */
    | { kind: 'remove' }
    | { kind: 'none' };

/**
 * Decide la acción según estrellas actuales, umbral y si el mensaje ya está publicado.
 * `count` ya debe excluir bots y (si procede) al autor.
 */
export function decideStarAction(input: { count: number; threshold: number; alreadyPosted: boolean }): StarAction {
    const reached = input.count >= input.threshold;
    if (reached && !input.alreadyPosted) return { kind: 'post', count: input.count };
    if (reached && input.alreadyPosted) return { kind: 'update', count: input.count };
    if (!reached && input.alreadyPosted) return { kind: 'remove' };
    return { kind: 'none' };
}

/** Emoji de intensidad según estrellas: ⭐ → 🌟 → ✨ → 💫. */
export function starTier(count: number): string {
    if (count >= 15) return '💫';
    if (count >= 10) return '✨';
    if (count >= 5) return '🌟';
    return STAR_EMOJI;
}
