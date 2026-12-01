/**
 * Programador de desbaneos: registra un sweep repetible en la cola y delega
 * el procesado en el caso de uso ProcessExpiredTempBans.
 */
import { moderation } from '../composition.js';
import Logger from '../utils/logger.js';
import _redis from '../jobs/redis.js';
const { QUEUE_TEMBANS, getQueue } = _redis;

const SWEEP_JOB = 'tempban-sweep';
const CHECK_INTERVAL_MS = 60 * 1000; // 1 minuto

class TempBanService {
    client!: any;
    queue!: any;

    constructor() {
        this.client = null;
        this.queue = null;
    }

    /**
     * Inicia el sweep. Primera pasada inmediata (como legacy) y luego cada
     * minuto vía BullMQ (sobrevive reinicios con Redis persistente).
     */
    start(client, queue: any = null) {
        if (this.queue) return; // ya iniciado

        this.client = client;
        this.queue = queue ?? getQueue(QUEUE_TEMBANS);
        this.queue.process(SWEEP_JOB, () => this.processExpiredBans());
        this.queue
            .add(SWEEP_JOB, {}, { jobId: SWEEP_JOB, repeat: { everyMs: CHECK_INTERVAL_MS } })
            .catch((err) => Logger.error(`[TempBanService] No se programó el sweep: ${err.message}`));
        this.processExpiredBans(); // primera pasada al arrancar
        Logger.info(`[TempBanService] Sweep programado (cada ${CHECK_INTERVAL_MS / 1000}s)`);
    }

    async stop() {
        if (this.queue) {
            await this.queue.close();
            this.queue = null;
            Logger.info('[TempBanService] Sweep detenido');
        }
    }

    /**
     * Busca tempbans vencidos y desbanea a los usuarios.
     */
    async processExpiredBans() {
        if (!this.client) return;

        try {
            const processor = moderation().createExpiredTempBanProcessor(this.client, this.client.user.id);
            const { processed, unbanned, skipped } = await processor.execute(50);
            if (processed > 0 || skipped > 0) {
                Logger.info(
                    `[TempBanService] Pasada completada: ${processed} procesados (${unbanned} desbaneos), ${skipped} omitidos`,
                );
            }
        } catch (err) {
            Logger.error(`[TempBanService] Error consultando tempbans vencidos: ${err.message}`);
        }
    }
}

export default new TempBanService();
