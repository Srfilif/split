/**
 * Plantilla de mensaje de bienvenida/despedida: formato, bloques de Components V2 y botones.
 * El contenido clásico (texto + embed) sigue en los campos planos de cada módulo;
 * la plantilla añade lo que ellos no cubren y es compartida por bot, API y dashboard.
 */
import { z } from 'zod';

// URL http(s) o un placeholder como {user.avatar}; el bot descarta lo que no sea URL tras resolverlo.
const URL_OR_PLACEHOLDER_RE = /^(https?:\/\/\S+|\{[\w.]+\}\S*)$/i;
const httpUrl = z.string().trim().max(500).regex(URL_OR_PLACEHOLDER_RE, 'Debe ser una URL http(s) o un placeholder');

export const TEMPLATE_LIMITS = {
    buttons: 5,
    blocks: 8,
    galleryImages: 3,
    textBlock: 4000,
    buttonLabel: 80,
} as const;

/** Botón de enlace (no necesita handler en el bot). */
export const templateButtonSchema = z.object({
    label: z.string().trim().min(1).max(TEMPLATE_LIMITS.buttonLabel),
    url: httpUrl,
    emoji: z.string().trim().max(64).nullish(),
});
export type TemplateButton = z.infer<typeof templateButtonSchema>;

export const templateImageSchema = z.object({
    url: httpUrl,
    description: z.string().trim().max(1024).nullish(),
    spoiler: z.boolean().optional(),
});
export type TemplateImage = z.infer<typeof templateImageSchema>;

export const templateBlockSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('text'), content: z.string().max(TEMPLATE_LIMITS.textBlock) }),
    z.object({
        type: z.literal('gallery'),
        images: z.array(templateImageSchema).min(1).max(TEMPLATE_LIMITS.galleryImages),
    }),
    z.object({ type: z.literal('separator') }),
]);
export type TemplateBlock = z.infer<typeof templateBlockSchema>;

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);

export const IMAGE_DESIGNS = ['classic', 'text', 'left', 'right'] as const;
export const AVATAR_SHAPES = ['circle', 'rounded', 'square'] as const;
export const IMAGE_POSITIONS = ['auto', 'attachment', 'embed'] as const;

/** Imagen de bienvenida/despedida generada por el bot (tarjeta PNG con avatar y textos). */
export const templateImageCardSchema = z.object({
    enabled: z.boolean().default(false),
    design: z.enum(IMAGE_DESIGNS).default('classic'),
    avatarShape: z.enum(AVATAR_SHAPES).default('circle'),
    backgroundColor: hex.default('#12152A'),
    backgroundUrl: httpUrl.nullish(),
    overlayColor: hex.default('#000000'),
    /** 0-100 */
    overlayOpacity: z.number().int().min(0).max(100).default(0),
    title: z.string().max(100).default('BIENVENIDO'),
    message: z.string().max(100).default('{server.name}'),
    colors: z
        .object({
            title: hex.default('#FFFFFF'),
            username: hex.default('#FFFFFF'),
            message: hex.default('#9AA3C7'),
            ring: hex.default('#7C5CFF'),
        })
        .default({ title: '#FFFFFF', username: '#FFFFFF', message: '#9AA3C7', ring: '#7C5CFF' }),
    position: z.enum(IMAGE_POSITIONS).default('auto'),
});
export type TemplateImageCard = z.infer<typeof templateImageCardSchema>;

export const MESSAGE_FORMATS = ['classic', 'components'] as const;

export const messageTemplateSchema = z.object({
    /** classic = texto + embed (campos planos del módulo); components = Components V2. */
    format: z.enum(MESSAGE_FORMATS).default('classic'),
    blocks: z.array(templateBlockSchema).max(TEMPLATE_LIMITS.blocks).default([]),
    buttons: z.array(templateButtonSchema).max(TEMPLATE_LIMITS.buttons).default([]),
    /** Color de acento del contenedor (solo components). */
    accentColor: z
        .string()
        .regex(/^#[0-9A-Fa-f]{6}$/)
        .nullish(),
    image: templateImageCardSchema.nullish(),
});
export type MessageTemplate = z.infer<typeof messageTemplateSchema>;

export const DEFAULT_TEMPLATE: MessageTemplate = { format: 'classic', blocks: [], buttons: [], accentColor: null };

/** Lectura tolerante: lo que no valida (datos antiguos o corruptos) vuelve a null. */
export function parseTemplate(value: unknown): MessageTemplate | null {
    if (value === null || value === undefined) return null;
    const parsed = messageTemplateSchema.safeParse(value);
    return parsed.success ? parsed.data : null;
}
