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
