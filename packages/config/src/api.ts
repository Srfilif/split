/**
 * Entorno de la API (fase 2). Sin legacy que replicar: validación estricta
 * desde el inicio, con secreto de sesión obligatorio en producción.
 */

import { z } from 'zod';
import { commaStringList, lenientLogLevel, lenientNodeEnv, portWithDefault, throwEnvError } from './shared.js';

export const apiEnvSchema = z
    .object({
        NODE_ENV: lenientNodeEnv,
        LOG_LEVEL: lenientLogLevel,
        PORT: portWithDefault(3000),
        PUBLIC_URL: z.preprocess(
            (value: unknown) => (value === undefined || value === '' ? undefined : value),
            z.string().min(1).optional(),
        ),
        FRONTEND_URL: z.preprocess(
            (value: unknown) => (value === undefined || value === '' ? 'http://localhost:5173' : value),
            z.string().min(1),
        ),
        DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//),
        REDIS_URL: z.preprocess(
            (value: unknown) => (value === undefined || value === '' ? 'redis://localhost:6379' : value),
            z.string().regex(/^rediss?:\/\//),
        ),
        SESSION_SECRET: z.string().optional().default(''),
        DISCORD_CLIENT_ID: z.string().min(1),
        DISCORD_CLIENT_SECRET: z.string().min(1),
        BOT_TOKEN: z.string().optional().default(''),
        CORS_ORIGINS: commaStringList,
        TRUST_PROXY: z.preprocess(
            (value: unknown) => (value === undefined || value === '' ? 'loopback' : value),
            z.string().min(1),
        ),
    })
    .refine((env) => env.NODE_ENV !== 'production' || env.SESSION_SECRET.length >= 32, {
        message: 'SESSION_SECRET debe tener al menos 32 caracteres en producción',
        path: ['SESSION_SECRET'],
    })
    .refine((env) => env.NODE_ENV !== 'production' || env.CORS_ORIGINS.length > 0, {
        message: 'CORS_ORIGINS debe listar al menos un origen en producción',
        path: ['CORS_ORIGINS'],
    });

export type ApiEnv = z.infer<typeof apiEnvSchema>;

export function loadApiEnv(env: NodeJS.ProcessEnv = process.env): ApiEnv {
    const parsed = apiEnvSchema.safeParse(env);
    if (!parsed.success) throwEnvError('api', parsed.error);
    return parsed.data;
}

export interface ApiConfig extends ApiEnv {
    baseUrl: string;
    callbackUrl: string;
    frontendUrl: string;
}

export function toApiConfig(env: ApiEnv): ApiConfig {
    const baseUrl = (env.PUBLIC_URL ?? `http://localhost:${env.PORT}`).replace(/\/$/, '');
    return {
        ...env,
        baseUrl,
        callbackUrl: `${baseUrl}/auth/callback`,
        frontendUrl: env.FRONTEND_URL.replace(/\/$/, ''),
    };
}
