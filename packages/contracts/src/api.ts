/**
 * DTOs de la API REST (paridad con apps/bot/src/dashboard/server.js).
 */

import { z } from 'zod';
import { moduleIdSchema } from './modules.js';

// ─────────────────────────────────────────
// Públicos
// ─────────────────────────────────────────

export const publicMetaSchema = z.object({
    clientId: z.string(),
    authEnabled: z.boolean(),
    inviteUrl: z.string().nullable(),
});
export type PublicMeta = z.infer<typeof publicMetaSchema>;

export const publicStatsSchema = z.object({
    online: z.boolean(),
    guilds: z.number(),
    users: z.number(),
    commands: z.number(),
    uptimeMs: z.number(),
    ping: z.number().nullable(),
    commandsExecuted: z.number().optional(),
});
export type PublicStats = z.infer<typeof publicStatsSchema>;

export const publicCommandsSchema = z.object({
    categories: z.record(
        z.string(),
        z.array(
            z.object({
                name: z.string(),
                description: z.string(),
            }),
        ),
    ),
});
export type PublicCommands = z.infer<typeof publicCommandsSchema>;

// ─────────────────────────────────────────
// Auth y guilds
// ─────────────────────────────────────────

export const sessionUserSchema = z.object({
    id: z.string(),
    username: z.string(),
    avatar: z.string().nullable(),
    globalName: z.string().nullable(),
});
export type SessionUser = z.infer<typeof sessionUserSchema>;

export const authMeSchema = z.object({ user: sessionUserSchema });
export type AuthMe = z.infer<typeof authMeSchema>;

export const guildListItemSchema = z.object({
    id: z.string(),
    name: z.string(),
    icon: z.string().nullable(),
    owner: z.boolean(),
    botIn: z.boolean(),
});
export type GuildListItem = z.infer<typeof guildListItemSchema>;

export const guildsResponseSchema = z.object({ guilds: z.array(guildListItemSchema) });
export type GuildsResponse = z.infer<typeof guildsResponseSchema>;

// ─────────────────────────────────────────
// Estructura del guild (canales/roles)
// ─────────────────────────────────────────

export const structureChannelSchema = z.object({
    id: z.string(),
    name: z.string(),
    type: z.number(),
    parentId: z.string().nullable(),
    position: z.number(),
});

export const structureCategorySchema = z.object({
    id: z.string(),
    name: z.string(),
});

export const structureRoleSchema = z.object({
    id: z.string(),
    name: z.string(),
    color: z.number(),
    position: z.number(),
    managed: z.boolean(),
    everyone: z.boolean(),
});

export const structureSchema = z.object({
    channels: z.array(structureChannelSchema),
    categories: z.array(structureCategorySchema),
    roles: z.array(structureRoleSchema),
});
export type GuildStructure = z.infer<typeof structureSchema>;

export const overviewResponseSchema = z.object({
    guild: z.object({
        id: z.string(),
        name: z.string(),
        icon: z.string().nullable(),
        memberCount: z.number().nullable(),
    }),
    structure: structureSchema,
    configs: z.record(z.string(), z.unknown()),
});
export type OverviewResponse = z.infer<typeof overviewResponseSchema>;

// ─────────────────────────────────────────
// Módulos y parámetros
// ─────────────────────────────────────────

export const moduleEnvelopeSchema = z.object({
    module: moduleIdSchema,
    config: z.unknown(),
});
export type ModuleEnvelope = z.infer<typeof moduleEnvelopeSchema>;

export const modulesResponseSchema = z.object({
    modules: z.array(
        z.object({
            id: moduleIdSchema,
            name: z.string(),
            description: z.string(),
            fields: z.array(z.unknown()),
        }),
    ),
});
