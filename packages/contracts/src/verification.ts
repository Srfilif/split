/**
 * Verificación de nuevos miembros: modo (botón, captcha, pregunta), roles, antigüedad mínima y expulsión por inactividad.
 * Se guarda como JSON en `verification_settings.config`.
 */
import { z } from 'zod';
import { snowflakeSchema } from './primitives.js';
import { ticketMessageSchema } from './ticket-panel.js';

export const VERIFICATION_LIMITS = {
    question: 200,
    answers: 10,
    answerLength: 100,
    buttonLabel: 80,
    maxAccountAgeDays: 365,
    maxKickMinutes: 60 * 24 * 7,
    maxAttempts: 10,
} as const;

export const VERIFICATION_MODES = ['BUTTON', 'CAPTCHA', 'QUESTION'] as const;
export type VerificationMode = (typeof VERIFICATION_MODES)[number];

const DEFAULT_PANEL_MESSAGE = ticketMessageSchema.parse({
    message: 'Para acceder al resto del servidor, verifícate pulsando el botón de abajo.',
    embedTitle: 'Verificación',
});

export const verificationConfigSchema = z.object({
    enabled: z.boolean().default(false),
    mode: z.enum(VERIFICATION_MODES).default('BUTTON'),
    verifiedRoleId: snowflakeSchema.nullish(),
    /** Rol que se da al entrar y se quita al verificarse (para ocultar canales a los no verificados). */
    unverifiedRoleId: snowflakeSchema.nullish(),
    /** Cuentas más nuevas que esto no pueden verificarse todavía (0 = sin mínimo). */
    minAccountAgeDays: z.number().int().min(0).max(VERIFICATION_LIMITS.maxAccountAgeDays).default(0),
    /** Expulsa a quien no se verifique en este tiempo (0 = nunca). */
    kickAfterMinutes: z.number().int().min(0).max(VERIFICATION_LIMITS.maxKickMinutes).default(0),
    maxAttempts: z.number().int().min(1).max(VERIFICATION_LIMITS.maxAttempts).default(3),
    question: z.string().trim().max(VERIFICATION_LIMITS.question).default(''),
    answers: z
        .array(z.string().trim().min(1).max(VERIFICATION_LIMITS.answerLength))
        .max(VERIFICATION_LIMITS.answers)
        .default([]),
    logChannelId: snowflakeSchema.nullish(),
    panelChannelId: snowflakeSchema.nullish(),
    buttonLabel: z.string().trim().min(1).max(VERIFICATION_LIMITS.buttonLabel).default('Verificarme'),
    panelMessage: ticketMessageSchema.default(DEFAULT_PANEL_MESSAGE),
});
export type VerificationConfig = z.infer<typeof verificationConfigSchema>;

export const DEFAULT_VERIFICATION_CONFIG: VerificationConfig = verificationConfigSchema.parse({});

/** Errores de configuración que impedirían verificar a nadie. */
export function verificationConfigIssues(config: VerificationConfig): string[] {
    const issues: string[] = [];
    if (!config.verifiedRoleId) issues.push('Elige el rol que se da al verificarse.');
    if (config.mode === 'QUESTION' && (config.question === '' || config.answers.length === 0)) {
        issues.push('El modo pregunta necesita una pregunta y al menos una respuesta válida.');
    }
    if (config.kickAfterMinutes > 0 && !config.unverifiedRoleId) {
        issues.push(
            'Para expulsar a quien no se verifique hace falta el rol de no verificado: así solo se expulsa a quienes lo reciban al entrar, nunca a los miembros antiguos.',
        );
    }
    if (config.unverifiedRoleId && config.unverifiedRoleId === config.verifiedRoleId) {
        issues.push('El rol de no verificado y el de verificado deben ser distintos.');
    }
    return issues;
}

export const verificationWriteSchema = verificationConfigSchema;

export const verificationStateSchema = z.object({
    config: z.preprocess((value) => {
        const parsed = verificationConfigSchema.safeParse(value ?? {});
        return parsed.success ? parsed.data : DEFAULT_VERIFICATION_CONFIG;
    }, verificationConfigSchema),
    messageId: z.string().nullable(),
    publishedAt: z.string().nullable(),
    publishRequestedAt: z.string().nullable(),
    publishError: z.string().nullable(),
    issues: z.array(z.string()),
});
export type VerificationState = z.infer<typeof verificationStateSchema>;

export function parseVerificationConfig(value: unknown): VerificationConfig {
    const parsed = verificationConfigSchema.safeParse(value ?? {});
    return parsed.success ? parsed.data : DEFAULT_VERIFICATION_CONFIG;
}
