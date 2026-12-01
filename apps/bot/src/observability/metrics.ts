import type { Client } from 'discord.js';
/**
 * Métricas Prometheus del bot. Cada proceso (shard) expone /metrics en
 * METRICS_PORT + id del shard. Desactivado si METRICS_PORT no está definido.
 */
import http from 'http';
import client, { Registry } from 'prom-client';
import Logger from '../utils/logger.js';

export const registry = new Registry();
let currentClient: Client | null = null;
let server: http.Server | null = null;
client.collectDefaultMetrics({ register: registry });

export const commandsTotal = new client.Counter({
    name: 'bot_commands_total',
    help: 'Comandos ejecutados',
    labelNames: ['command', 'status'] as const,
    registers: [registry],
});

export const commandDuration = new client.Histogram({
    name: 'bot_command_duration_seconds',
    help: 'Duración de los comandos',
    labelNames: ['command'] as const,
    buckets: [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
    registers: [registry],
});

const guildsGauge = new client.Gauge({
    name: 'bot_guilds',
    help: 'Servidores en este shard',
    registers: [registry],
    collect() {
        guildsGauge.set(currentClient?.guilds?.cache?.size ?? 0);
    },
});

const pingGauge = new client.Gauge({
    name: 'bot_ws_ping_ms',
    help: 'Latencia del websocket con Discord',
    registers: [registry],
    collect() {
        pingGauge.set(currentClient?.ws?.ping ?? 0);
    },
});

/** Mide un comando: éxito o error, y su duración. */
export async function measureCommand<T>(command: string, run: () => Promise<T>): Promise<T> {
    const end = commandDuration.startTimer({ command });
    try {
        const result = await run();
        commandsTotal.inc({ command, status: 'ok' });
        return result;
    } catch (error) {
        commandsTotal.inc({ command, status: 'error' });
        throw error;
    } finally {
        end();
    }
}

export function startMetricsServer(botClient: Client): void {
    const base = Number(process.env.METRICS_PORT);
    if (!Number.isInteger(base) || base <= 0 || server) return;
    currentClient = botClient;
    const port = base + (botClient.shard?.ids?.[0] ?? 0);
    server = http
        .createServer(async (req, res) => {
            if (req.url !== '/metrics') {
                res.writeHead(404).end();
                return;
            }
            res.writeHead(200, { 'Content-Type': registry.contentType });
            res.end(await registry.metrics());
        })
        .listen(port, () => Logger.info(`[Metrics] /metrics en :${port}`));
    server.unref();
}

export function stopMetricsServer(): void {
    server?.close();
    server = null;
}
