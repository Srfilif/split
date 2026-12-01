/**
 * Importación de niveles desde el ranking público de MEE6 (endpoint no oficial, puede cambiar sin aviso).
 * Solo funciona si el ranking del servidor es público en MEE6.
 */
import { levelFromTotalXp } from '@split/core';

export interface Mee6Player {
    userId: string;
    xp: number;
    level: number;
    messageCount: number;
}

const BASE = 'https://mee6.xyz/api/plugins/levels/leaderboard';
const PAGE_SIZE = 1000;
const MAX_PAGES = 20;
const SNOWFLAKE = /^\d{17,20}$/;

/** Convierte una página de la API; ignora entradas mal formadas. El nivel se recalcula con nuestra curva. */
export function parseMee6Page(json: unknown): Mee6Player[] {
    const players = (json as { players?: unknown } | null)?.players;
    if (!Array.isArray(players)) return [];
    const result: Mee6Player[] = [];
    for (const raw of players) {
        const entry = raw as { id?: unknown; xp?: unknown; message_count?: unknown } | null;
        if (!entry || typeof entry.id !== 'string' || !SNOWFLAKE.test(entry.id)) continue;
        if (typeof entry.xp !== 'number' || !Number.isFinite(entry.xp) || entry.xp < 0) continue;
        const xp = Math.floor(entry.xp);
        const messageCount =
            typeof entry.message_count === 'number' && entry.message_count >= 0 ? Math.floor(entry.message_count) : 0;
        result.push({ userId: entry.id, xp, level: levelFromTotalXp(xp), messageCount });
    }
    return result;
}

export class Mee6ImportError extends Error {}

/** Descarga todo el ranking (hasta MAX_PAGES x 1000 jugadores). */
export async function fetchMee6Leaderboard(guildId: string, fetchFn: typeof fetch = fetch): Promise<Mee6Player[]> {
    if (!SNOWFLAKE.test(guildId)) throw new Mee6ImportError('ID de servidor inválido.');
    const all: Mee6Player[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
        const response = await fetchFn(`${BASE}/${guildId}?page=${page}&limit=${PAGE_SIZE}`, {
            signal: AbortSignal.timeout(10_000),
            redirect: 'error',
        });
        if (response.status === 401 || response.status === 404) {
            throw new Mee6ImportError(
                'MEE6 no tiene un ranking público para este servidor. Actívalo en el dashboard de MEE6.',
            );
        }
        if (!response.ok) throw new Mee6ImportError(`MEE6 respondió ${response.status}.`);
        const batch = parseMee6Page(await response.json());
        all.push(...batch);
        if (batch.length < PAGE_SIZE) break;
    }
    return all;
}
