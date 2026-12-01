/**
 * Diseño de la tarjeta de rango (/rank): PNG que genera el bot.
 */
import { z } from 'zod';

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);

export const RANK_CARD_DESIGNS = ['classic', 'left', 'right'] as const;
export const RANK_CARD_FONTS = ['inter', 'space-grotesk', 'jetbrains-mono'] as const;

export const rankCardSchema = z.object({
    design: z.enum(RANK_CARD_DESIGNS).default('classic'),
    font: z.enum(RANK_CARD_FONTS).default('space-grotesk'),
    backgroundColor: hex.default('#12152A'),
    /** Solo https; el bot descarta lo que no pueda descargar. */
    backgroundUrl: z
        .string()
        .trim()
        .max(500)
        .regex(/^https:\/\/\S+$/i)
        .nullish(),
    overlayColor: hex.default('#000000'),
    /** 0-100 */
    overlayOpacity: z.number().int().min(0).max(100).default(40),
    colors: z
        .object({
            text: hex.default('#FFFFFF'),
            rank: hex.default('#FFFFFF'),
            bar: hex.default('#7C5CFF'),
            barBackground: hex.default('#484B4E'),
        })
        .default({ text: '#FFFFFF', rank: '#FFFFFF', bar: '#7C5CFF', barBackground: '#484B4E' }),
});
export type RankCard = z.infer<typeof rankCardSchema>;

export const DEFAULT_RANK_CARD: RankCard = rankCardSchema.parse({});

/** Lectura tolerante: lo inválido vuelve al diseño por defecto. */
export function parseRankCard(value: unknown): RankCard {
    const parsed = rankCardSchema.safeParse(value ?? {});
    return parsed.success ? parsed.data : DEFAULT_RANK_CARD;
}
