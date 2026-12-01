/**
 * Códigos de error estables de la API y sobre HTTP.
 *
 * El cuerpo de error es siempre { error, code, details?, botIn? }.
 * `details` lleva fallos de validación campo a campo; `botIn: false`
 * acompaña a BOT_MISSING para que el frontend oferte la invitación.
 */

import { z } from 'zod';

export const ERROR_CODES = [
    'VALIDATION_ERROR',
    'UNAUTHORIZED',
    'FORBIDDEN',
    'NOT_FOUND',
    'BOT_MISSING',
    'RATE_LIMITED',
    'INTERNAL',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export const errorCodeSchema = z.enum(ERROR_CODES);

export const ERROR_STATUS: Record<ErrorCode, number> = {
    VALIDATION_ERROR: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    BOT_MISSING: 409,
    RATE_LIMITED: 429,
    INTERNAL: 500,
};

export const errorEnvelopeSchema = z.object({
    error: z.string().min(1),
    code: errorCodeSchema,
    details: z.unknown().optional(),
    botIn: z.boolean().optional(),
});

export type ErrorEnvelope = z.infer<typeof errorEnvelopeSchema>;

export interface ValidationIssue {
    path: string;
    message: string;
}

/** Mínimo estructural para mapear issues sin depender de zod. */
export interface ZodIssuesLike {
    issues: Array<{ path: Array<PropertyKey>; message: string }>;
}

/** Convierte los issues de Zod al formato campo-a-campo de `details`. */
export function zodIssuesToDetails(error: ZodIssuesLike): ValidationIssue[] {
    return error.issues.map((issue) => ({
        path: issue.path.map((part) => String(part)).join('.'),
        message: issue.message,
    }));
}

export function errorResponse(
    code: ErrorCode,
    message: string,
    extra?: { details?: unknown; botIn?: boolean },
): ErrorEnvelope {
    return { error: message, code, ...extra };
}
