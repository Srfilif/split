import { publicMetaSchema, publicStatsSchema } from '@split/contracts';
import type { PublicMeta, PublicStats } from '@split/contracts';

/**
 * Datos públicos para el build estático (invitación y stats iniciales).
 * Si la API no responde se usan fallbacks y el build NO falla; el navegador refresca las stats al cargar.
 */
function serverApiUrl(): string {
    return process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
}

export const FALLBACK_META: PublicMeta = { clientId: '', authEnabled: false, inviteUrl: null };
export const FALLBACK_STATS: PublicStats = {
    online: false, guilds: 0, users: 0, commands: 0, uptimeMs: 0, ping: null,
};

async function fetchJson(path: string): Promise<unknown> {
    try {
        const res = await fetch(`${serverApiUrl()}${path}`, { signal: AbortSignal.timeout(5000) });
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
