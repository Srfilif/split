/**
 * Identidad de marca de Split: tokens tipados y utilidades de color.
 * La fuente única es `tokens.json`; el generador (`pnpm --filter @split/brand assets`) deriva de ella
 * los SVG/PNG, `tokens.css` y la guía.
 */
import tokens from '../tokens.json';

export const brand = tokens;
export type Brand = typeof tokens;

/** Color de embed de Discord como entero (0xRRGGBB). */
export function embedColorInt(hex: string): number {
    const clean = hex.replace('#', '');
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) throw new Error(`Color inválido: ${hex}`);
    return parseInt(clean, 16);
}

function channel(value: number): number {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Luminancia relativa WCAG 2.x. */
export function luminance(hex: string): number {
    const n = embedColorInt(hex);
    return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** Ratio de contraste WCAG 2.x entre dos colores (1 a 21). */
export function contrastRatio(foreground: string, background: string): number {
    const [a, b] = [luminance(foreground), luminance(background)];
    const [light, dark] = a >= b ? [a, b] : [b, a];
    return (light + 0.05) / (dark + 0.05);
}
