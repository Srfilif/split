/**
 * Retención de datos: al quitar el bot de un servidor se programa el borrado de todos sus datos tras un periodo
 * de gracia (30 días por defecto, GUILD_DATA_RETENTION_DAYS). Si el bot vuelve antes, se cancela.
 * Antes de borrar se confirma por la API de Discord que el bot realmente ya no está en el servidor
 * (con shards la caché local no basta).
 */
import { PrismaGuildPurgeStore, purgeDate } from '@split/core';
import db from '../database/index.js';
import Logger from '../utils/logger.js';

let store: PrismaGuildPurgeStore | null = null;
const purges = () => (store ??= new PrismaGuildPurgeStore(db.getPrisma()));

const SWEEP_MS = 60 * 60 * 1000;
const DEFAULT_GRACE_DAYS = 30;
/** Códigos de error de Discord: servidor desconocido (10004) y sin acceso (50001). */
const ABSENT_CODES = new Set([10004, 50001]);

export function graceDays(env: NodeJS.ProcessEnv = process.env): number {
    const value = Number(env.GUILD_DATA_RETENTION_DAYS);
    return Number.isFinite(value) && value >= 1 && value <= 365 ? Math.floor(value) : DEFAULT_GRACE_DAYS;
}

/** Resultado de preguntar a Discord por el servidor: el bot está, ya no está, o no se pudo saber. */
export function classifyGuildLookup(error: unknown): 'present' | 'absent' | 'unknown' {
    if (error === null || error === undefined) return 'present';
    const code = (error as { code?: unknown }).code;
    const status = (error as { status?: unknown }).status;
    if (typeof code === 'number' && ABSENT_CODES.has(code)) return 'absent';
    if (status === 404 || status === 403) return 'absent';
    return 'unknown';
}

class DataRetentionService {
    private timer: ReturnType<typeof setInterval> | null = null;

    start(client) {
        if (this.timer) return;
        // Servidores que volvieron mientras el bot estaba apagado.
        void Promise.all(client.guilds.cache.map((guild) => purges().cancel(guild.id))).catch((error) =>
            Logger.warn(`[Retention] cancelar al arrancar: ${error.message}`),
        );
        this.timer = setInterval(() => {
            void this.runDue(client).catch((error) => Logger.warn(`[Retention] barrido: ${error.message}`));
        }, SWEEP_MS);
        this.timer.unref();
    }

    stop() {
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
    }

    /** El bot salió o lo expulsaron: se programa el borrado. Una caída de Discord (servidor no disponible) no cuenta. */
    async onGuildRemoved(guild) {
        if (guild.available === false) return;
        const days = graceDays();
        await purges().schedule(guild.id, purgeDate(new Date(), days), 'guildDelete');
        Logger.info(`[Retention] Bot fuera de ${guild.id}: sus datos se borrarán en ${days} días si no vuelve.`);
    }

    /** El bot (re)entra: se cancela cualquier borrado pendiente. */
    async onGuildAdded(guild) {
        if (await purges().cancel(guild.id))
            Logger.info(`[Retention] Bot de vuelta en ${guild.id}: borrado cancelado.`);
    }

    async runDue(client) {
        for (const due of await purges().due(new Date())) {
            const outcome = await client.rest.get(`/guilds/${due.guildId}`).then(
                () => classifyGuildLookup(null),
                (error: unknown) => classifyGuildLookup(error),
            );
            if (outcome === 'present') {
                await purges().cancel(due.guildId);
                Logger.info(`[Retention] ${due.guildId}: el bot sigue dentro, borrado cancelado.`);
            } else if (outcome === 'absent') {
                const counts = await purges().purgeNow(due.guildId);
                const rows = Object.values(counts).reduce((sum, n) => sum + n, 0);
                Logger.info(
                    `[Retention] Datos de ${due.guildId} borrados (${rows} filas en ${Object.keys(counts).length} tablas).`,
                );
            } else {
                Logger.warn(
                    `[Retention] No se pudo confirmar la salida de ${due.guildId}; se reintenta en la próxima pasada.`,
                );
            }
        }
    }
}

export default new DataRetentionService();
