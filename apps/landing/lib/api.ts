import { env } from 'node:process';
import { publicCommandsSchema, publicMetaSchema, publicStatsSchema } from '@split/contracts';
import type { PublicCommands, PublicMeta, PublicStats } from '@split/contracts';

/**
 * Datos públicos para la landing. Se leen en el build (export estático);
 * si la API no responde, se usan fallbacks y el build NO falla.
 */
function baseUrl(): string {
    return env.API_URL ?? env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
}

/** Base para el navegador (se pasa como prop a los componentes cliente). */
export function browserApiBaseUrl(): string {
    return env.NEXT_PUBLIC_API_URL ?? '';
}

export function dashboardUrl(): string {
    return env.NEXT_PUBLIC_DASHBOARD_URL ?? 'http://localhost:5173';
}

export const FALLBACK_META: PublicMeta = { clientId: '', authEnabled: false, inviteUrl: null };
export const FALLBACK_STATS: PublicStats = {
    online: false, guilds: 0, users: 0, commands: 0, uptimeMs: 0, ping: null,
};
export const FALLBACK_COMMANDS: PublicCommands = { categories: {} };

async function fetchJson(path: string): Promise<unknown> {
    try {
        const res = await fetch(`${baseUrl()}${path}`);
        if (!res.ok) return null;
        return (await res.json()) as unknown;
    } catch {
        return null;
    }
}

export async function getMeta(): Promise<PublicMeta> {
    const parsed = publicMetaSchema.safeParse(await fetchJson('/api/public/meta'));
    return parsed.success ? parsed.data : FALLBACK_META;
}

export async function getStats(): Promise<PublicStats> {
    const parsed = publicStatsSchema.safeParse(await fetchJson('/api/public/stats'));
    return parsed.success ? parsed.data : FALLBACK_STATS;
}

export async function getCommands(): Promise<PublicCommands> {
    const parsed = publicCommandsSchema.safeParse(await fetchJson('/api/public/commands'));
    return parsed.success ? parsed.data : FALLBACK_COMMANDS;
}
