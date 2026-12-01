/**
 * DTOs del recurso "comandos personalizados" (CRUD por servidor).
 */
import { z } from 'zod';

export const customCommandSchema = z.object({
    id: z.number().int(),
    name: z.string(),
    response: z.string(),
    createdBy: z.string(),
});
export type CustomCommandDto = z.infer<typeof customCommandSchema>;

export const customCommandsResponseSchema = z.object({
    commands: z.array(customCommandSchema),
    limit: z.number().int(),
});
export type CustomCommandsResponse = z.infer<typeof customCommandsResponseSchema>;

export const createCustomCommandBodySchema = z.object({
    name: z.string().min(1).max(33),
    response: z.string().min(1).max(2000),
});
export type CreateCustomCommandBody = z.infer<typeof createCustomCommandBodySchema>;

// ── Reaction roles (solo lectura desde el dashboard) ──

export const reactionRolePanelSchema = z.object({
    id: z.number().int(),
    channelId: z.string(),
    messageId: z.string().nullable(),
    title: z.string(),
    description: z.string().nullable(),
    items: z.array(z.object({ roleId: z.string(), label: z.string(), emoji: z.string().nullable() })),
});
export type ReactionRolePanelDto = z.infer<typeof reactionRolePanelSchema>;

export const reactionRolePanelsResponseSchema = z.object({ panels: z.array(reactionRolePanelSchema) });
export type ReactionRolePanelsResponse = z.infer<typeof reactionRolePanelsResponseSchema>;
