/**
 * Autoroles: reglas al entrar y menús de roles (desplegable o botones).
 * Se guardan como JSON (`auto_role_settings.config` y `role_menus.config`).
 */
import { z } from 'zod';
import { snowflakeSchema } from './primitives.js';
import { ticketMessageSchema } from './ticket-panel.js';

export const AUTOROLE_LIMITS = {
    rules: 10,
    maxDelayMinutes: 60 * 24 * 7,
    menuRoles: 25,
    menuLabel: 80,
    menuDescription: 100,
    maxMenus: 10,
    placeholder: 150,
} as const;

export const AUTOROLE_TARGETS = ['all', 'humans', 'bots'] as const;
export type AutoRoleTarget = (typeof AUTOROLE_TARGETS)[number];

export const autoRoleRuleSchema = z.object({
    id: z.string().regex(/^[a-z0-9]{4,16}$/),
    roleId: snowflakeSchema,
    /** A quién se aplica: todos, solo personas o solo bots. */
    target: z.enum(AUTOROLE_TARGETS).default('humans'),
    /** Minutos de espera tras entrar antes de dar el rol (0 = al instante). */
    delayMinutes: z.number().int().min(0).max(AUTOROLE_LIMITS.maxDelayMinutes).default(0),
});
export type AutoRoleRule = z.infer<typeof autoRoleRuleSchema>;

export const autoRolesConfigSchema = z.object({
    enabled: z.boolean().default(false),
    rules: z.array(autoRoleRuleSchema).max(AUTOROLE_LIMITS.rules).default([]),
});
export type AutoRolesConfig = z.infer<typeof autoRolesConfigSchema>;

export const DEFAULT_AUTOROLES_CONFIG: AutoRolesConfig = autoRolesConfigSchema.parse({});

export function parseAutoRolesConfig(value: unknown): AutoRolesConfig {
    const parsed = autoRolesConfigSchema.safeParse(value ?? {});
    return parsed.success ? parsed.data : DEFAULT_AUTOROLES_CONFIG;
}

export const autoRolesStateSchema = z.object({
    config: z.preprocess(parseAutoRolesConfig, autoRolesConfigSchema),
    /** Cambios de rol programados que siguen pendientes (retrasos y roles temporales). */
    scheduled: z.number().int(),
});
export type AutoRolesState = z.infer<typeof autoRolesStateSchema>;

// ── Menús de roles ──────────────────────────────

export const ROLE_MENU_MODES = ['dropdown', 'buttons'] as const;

export const roleMenuItemSchema = z.object({
    roleId: snowflakeSchema,
    label: z.string().trim().min(1).max(AUTOROLE_LIMITS.menuLabel),
    emoji: z.string().trim().max(64).nullish(),
    description: z.string().trim().max(AUTOROLE_LIMITS.menuDescription).nullish(),
});
export type RoleMenuItem = z.infer<typeof roleMenuItemSchema>;

const DEFAULT_MENU_MESSAGE = ticketMessageSchema.parse({
    message: 'Elige tus roles con el menú de abajo.',
    embedTitle: 'Roles',
});

export const roleMenuConfigSchema = z
    .object({
        mode: z.enum(ROLE_MENU_MODES).default('dropdown'),
        placeholder: z.string().trim().max(AUTOROLE_LIMITS.placeholder).default('Selecciona tus roles'),
        /** Cuántos roles del menú puede tener a la vez (1 = excluyentes). Solo desplegable. */
        maxSelect: z.number().int().min(1).max(AUTOROLE_LIMITS.menuRoles).default(1),
        items: z.array(roleMenuItemSchema).min(1).max(AUTOROLE_LIMITS.menuRoles),
        message: ticketMessageSchema.default(DEFAULT_MENU_MESSAGE),
    })
    .refine((config) => new Set(config.items.map((item) => item.roleId)).size === config.items.length, {
        message: 'Un rol solo puede aparecer una vez en el menú',
        path: ['items'],
    })
    // Los botones caben en 5 filas de 5 (limite de Discord).
    .refine((config) => config.mode !== 'buttons' || config.items.length <= 25, {
        message: 'Máximo 25 botones',
        path: ['items'],
    });
export type RoleMenuConfig = z.infer<typeof roleMenuConfigSchema>;

export function parseRoleMenuConfig(value: unknown): RoleMenuConfig | null {
    const parsed = roleMenuConfigSchema.safeParse(value);
    return parsed.success ? parsed.data : null;
}

export const roleMenuWriteSchema = z.object({
    name: z.string().trim().min(1).max(100),
    channelId: snowflakeSchema,
    config: roleMenuConfigSchema,
});
export type RoleMenuWrite = z.infer<typeof roleMenuWriteSchema>;

export const roleMenuSchema = z.object({
    id: z.number().int(),
    name: z.string(),
    channelId: z.string(),
    messageId: z.string().nullable(),
    publishedAt: z.string().nullable(),
    publishRequestedAt: z.string().nullable(),
    publishError: z.string().nullable(),
    // Un menú guardado con datos antiguos o corruptos se muestra vacío en vez de romper la lista.
    config: z.unknown().transform((value) => parseRoleMenuConfig(value)),
});
export type RoleMenu = z.infer<typeof roleMenuSchema>;

export const roleMenusResponseSchema = z.object({ menus: z.array(roleMenuSchema), limit: z.number().int() });
export type RoleMenusResponse = z.infer<typeof roleMenusResponseSchema>;
