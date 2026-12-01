/**
 * Entorno del bot (paridad con apps/bot/.env.example y dashboard/config.js).
 *
 * Diferencia intencional: DASHBOARD_PORT con basura falla en lugar de caer
 * a 3000 en silencio (fail fast); el bot adoptará este esquema más adelante.
 */

import { z } from 'zod';
import {
    commaStringList,
    enabledUnlessFalse,
    enabledWhenTrue,
    lenientLogLevel,
    lenientNodeEnv,
    portWithDefault,
    throwEnvError,
} from './shared.js';

export const botEnvSchema = z.object({
    DISCORD_TOKEN: z.string().min(1),
    CLIENT_ID: z.string().min(1),
    GUILD_ID: z.preprocess(
        (value: unknown) => (value === undefined || value === '' ? undefined : value),
        z.string().min(1).optional(),
    ),
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//),
    OWNER_IDS: commaStringList,
    LOG_LEVEL: lenientLogLevel,
    LOG_TO_FILE: enabledUnlessFalse,
    LOG_DIR: z.preprocess(
        (value: unknown) => (value === undefined || value === '' ? 'logs' : value),
        z.string().min(1),
    ),
    LOG_RETENTION_DAYS: z.preprocess((value: unknown) => {
        if (value === undefined) return 14;
        const parsed = parseInt(String(value), 10);
        return Number.isNaN(parsed) ? 0 : parsed;
    }, z.number().int()),
    NODE_ENV: lenientNodeEnv,
    ENABLE_DASHBOARD: enabledWhenTrue,
    DASHBOARD_PORT: portWithDefault(3000),
    DASHBOARD_URL: z.preprocess(
        (value: unknown) => (value === undefined || value === '' ? undefined : value),
        z.string().min(1).optional(),
    ),
    CLIENT_SECRET: z.string().optional().default(''),
    DASHBOARD_SECRET: z.string().optional().default(''),
});

export type BotEnv = z.infer<typeof botEnvSchema>;

export function loadBotEnv(env: NodeJS.ProcessEnv = process.env): BotEnv {
    const parsed = botEnvSchema.safeParse(env);
    if (!parsed.success) throwEnvError('bot', parsed.error);
    return parsed.data;
}

export interface DashboardConfig {
    enabled: boolean;
    port: number;
    baseUrl: string;
    clientId: string;
    clientSecret: string;
    sessionSecret: string;
    botToken: string;
}

/** Replica dashboardConfig(): default de URL y barra final fuera. */
export function toDashboardConfig(env: BotEnv): DashboardConfig {
    const baseUrl = (env.DASHBOARD_URL ?? `http://localhost:${env.DASHBOARD_PORT}`).replace(/\/$/, '');
    return {
        enabled: env.ENABLE_DASHBOARD,
        port: env.DASHBOARD_PORT,
        baseUrl,
        clientId: env.CLIENT_ID,
        clientSecret: env.CLIENT_SECRET,
        sessionSecret: env.DASHBOARD_SECRET,
        botToken: env.DISCORD_TOKEN,
    };
}
