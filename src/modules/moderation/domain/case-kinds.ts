/**
 * Clases de acción y fuente de los casos. Uniones de strings
 * (sin enums: erasableSyntaxOnly) sincronizadas con Prisma.
 */
export const MODERATION_ACTIONS = [
    'WARN',
    'KICK',
    'BAN',
    'UNBAN',
    'TIMEOUT',
    'UNTIMEOUT',
    'SOFTBAN',
    'AUTOMOD',
    'PURGE',
] as const;

export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

export const MODERATION_SOURCES = ['BOT', 'MODERATOR', 'AUTOMOD', 'SYSTEM'] as const;

export type ModerationSource = (typeof MODERATION_SOURCES)[number];

/** Acciones válidas como auto-sanción por warns. */
export const AUTO_ACTIONS = ['TIMEOUT', 'KICK', 'BAN'] as const;

export type AutoAction = (typeof AUTO_ACTIONS)[number];

export function isAutoAction(value: string): value is AutoAction {
    return (AUTO_ACTIONS as readonly string[]).includes(value);
}
