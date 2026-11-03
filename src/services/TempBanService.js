/**
 * Fachada del programador de desbaneos: conserva el intervalo de sondeo
 * delegando el procesado en el caso de uso ProcessExpiredTempBans.
 */
const { moderation } = require('../composition');
const Logger = require('../utils/logger');

const CHECK_INTERVAL_MS = 60 * 1000; // 1 minuto

class TempBanService {
    constructor() {
        this.interval = null;
        this.client = null;
    }

    /**
     * Inicia el scheduler. Procesa de inmediato y luego cada minuto.
     * @param {import('discord.js').Client} client
     */
    start(client) {
        if (this.interval) return; // ya iniciado

        this.client = client;
        this.processExpiredBans(); // primera pasada al arrancar
        this.interval = setInterval(() => this.processExpiredBans(), CHECK_INTERVAL_MS);
        Logger.info(`[TempBanService] Scheduler iniciado (cada ${CHECK_INTERVAL_MS / 1000}s)`);
    }

    stop() {
        if (this.interval) {
            clearInterval(this.interval);
            this.interval = null;
            Logger.info('[TempBanService] Scheduler detenido');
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
                Logger.info(`[TempBanService] Pasada completada: ${processed} procesados (${unbanned} desbaneos), ${skipped} omitidos`);
            }
        } catch (err) {
            Logger.error(`[TempBanService] Error consultando tempbans vencidos: ${err.message}`);
        }
    }
}

module.exports = new TempBanService();
