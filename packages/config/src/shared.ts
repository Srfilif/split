/**
 * Primitivas compartidas de env. Los mensajes de error nunca incluyen valores.
 */

import { z } from 'zod';

export const logLevelSchema = z.enum(['error', 'warn', 'info', 'debug', 'silly']);
export type LogLevel = z.infer<typeof logLevelSchema>;

/** Alias heredados de apps/bot/src/utils/logger.js. */
const LOG_LEVEL_ALIASES: Record<string, LogLevel> = {
    err: 'error',
    wrn: 'warn',
    warning: 'warn',
    dbg: 'debug',
    dev: 'debug',
    development: 'debug',
    verbose: 'silly',
    trace: 'silly',
    prod: 'info',
    production: 'info',
    '0': 'error',
    '1': 'warn',
    '2': 'info',
    '3': 'debug',
    '4': 'silly',
    '5': 'silly',
};

/** Normaliza el nivel; lo desconocido cae a 'info' como en el logger. */
export function normalizeLogLevel(value: unknown): LogLevel {
    if (typeof value !== 'string') return 'info';
    const raw = value.toLowerCase().trim();
    const parsed = logLevelSchema.safeParse(raw);
    if (parsed.success) return parsed.data;
    return LOG_LEVEL_ALIASES[raw] ?? 'info';
}

export const lenientLogLevel = z.preprocess(normalizeLogLevel, logLevelSchema);

/** Semántica LOG_TO_FILE: todo excepto 'false' activa. */
export const enabledUnlessFalse = z.preprocess((value: unknown) => value !== 'false', z.boolean());

/** Semántica ENABLE_*: solo 'true' activa. */
export const enabledWhenTrue = z.preprocess((value: unknown) => value === 'true' || value === true, z.boolean());

export const nodeEnvSchema = z.enum(['development', 'test', 'production']);
export type NodeEnv = z.infer<typeof nodeEnvSchema>;

export const lenientNodeEnv = z.preprocess(
    (value: unknown) => (value === undefined || value === '' ? 'development' : value),
    nodeEnvSchema,
);

/** Puerto TCP con fallback; las cadenas numéricas valen, la basura falla. */
export function portWithDefault(fallback: number) {
    return z.preprocess((value: unknown) => {
        if (value === undefined || value === null || value === '') return fallback;
        if (typeof value === 'number') return value;
        if (typeof value === 'string' && value.trim() !== '') {
            const parsed = Number(value);
            return Number.isInteger(parsed) ? parsed : value;
        }
        return value;
    }, z.number().int().min(1).max(65535));
}

/**
 * Lista separada por comas (OWNER_IDS, CORS_ORIGINS):
 * recorta, filtra vacíos y dedup, como el bot hace con OWNER_IDS.
 */
export const commaStringList = z.preprocess(
    (value: unknown) => {
        if (value === undefined || value === null || value === '') return [];
        const items = Array.isArray(value) ? value : String(value).split(',');
        const out: string[] = [];
        for (const item of items) {
            const text = String(item).trim();
            if (text === '' || out.includes(text)) continue;
            out.push(text);
        }
        return out;
    },
    z.array(z.string().min(1)),
);

/** Resume los fallos con claves, sin valores (nunca filtra secretos). */
export function formatEnvIssues(error: z.ZodError): string {
    return error.issues.map((issue) => `${issue.path.join('.') || '(raíz)'}: ${issue.message}`).join('; ');
}

/** Lanza el error estándar de env inválido para una app. */
export function throwEnvError(scope: string, error: z.ZodError): never {
    throw new Error(`Invalid ${scope} env: ${formatEnvIssues(error)}`);
}
