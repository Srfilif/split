/**
 * jobs/stats-publisher.js
 * Publica en Redis lo que sirven /api/public/stats y /api/public/commands:
 * stats cada 30s (TTL 90s) y catálogo una vez por arranque (TTL 24h).
 */
import {
    BOT_COMMANDS_KEY,
    BOT_COMMANDS_TTL_SECONDS,
    BOT_STATS_KEY,
    BOT_STATS_TTL_SECONDS,
    botCommandsPayloadSchema,
    botStatsPayloadSchema,
} from '@split/contracts';
import Logger from '../utils/logger.js';
import _redis from './redis.js';
const { getCache } = _redis;

const STATS_INTERVAL_MS = 30 * 1000;

class StatsPublisher {
    interval!: NodeJS.Timeout | null;
    client!: any;
    cache!: any;

    constructor() {
        this.interval = null;
        this.client = null;
        this.cache = null;
    }

    start(client, cache: any = null) {
        if (this.interval) return;
        this.client = client;
        this.cache = cache ?? getCache();
        this.publishStats().catch((err) => Logger.warn(`[StatsPublisher] ${err.message}`));
        this.publishCommands().catch((err) => Logger.warn(`[StatsPublisher] ${err.message}`));
        this.interval = setInterval(() => {
            this.publishStats().catch((err) => Logger.warn(`[StatsPublisher] ${err.message}`));
        }, STATS_INTERVAL_MS);
        if (typeof this.interval.unref === 'function') this.interval.unref();
        Logger.info('[StatsPublisher] Publicación de stats iniciada (cada 30s)');
    }

    stop() {
        if (this.interval) {
            clearInterval(this.interval);
            this.interval = null;
        }
    }

    statsPayload() {
        const stats = typeof this.client.getStats === 'function' ? this.client.getStats() : {};
        return {
            online: true,
            guilds: this.client.guilds?.cache?.size ?? 0,
            users: this.client.users?.cache?.size ?? 0,
            commands: this.client.commands?.size ?? 0,
            uptimeMs: stats.uptime?.total ?? 0,
            ping: stats.ping ?? null,
            commandsExecuted: stats.commandsExecuted ?? 0,
            at: Date.now(),
        };
    }

    commandsPayload() {
        const categories: Record<string, Array<{ name: string; description: string }>> = {};
        if (this.client.commands) {
            for (const cmd of this.client.commands.values()) {
                const cat = cmd.category ?? 'general';
                if (!categories[cat]) categories[cat] = [];
                categories[cat].push({ name: cmd.data?.name, description: cmd.data?.description ?? '' });
            }
        }
        return { categories };
    }

    async publishStats() {
        if (!this.client || !this.cache) return;
        const payload = this.statsPayload();
        const shard = this.client.shard;
        if (shard) {
            // Con sharding solo el shard 0 publica, con los totales de todos.
            if (!shard.ids.includes(0)) return;
            const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
            payload.guilds = sum(await shard.fetchClientValues('guilds.cache.size'));
            payload.users = sum(
                await shard.broadcastEval((c) => c.guilds.cache.reduce((n, g) => n + g.memberCount, 0)),
            );
        }
        const parsed = botStatsPayloadSchema.safeParse(payload);
        if (!parsed.success) {
            Logger.warn('[StatsPublisher] Payload de stats inválido, se omite');
            return;
        }
        await this.cache.set(BOT_STATS_KEY, JSON.stringify(parsed.data), BOT_STATS_TTL_SECONDS);
    }

    async publishCommands() {
        if (!this.client || !this.cache) return;
        if (this.client.shard && !this.client.shard.ids.includes(0)) return;
        const parsed = botCommandsPayloadSchema.safeParse(this.commandsPayload());
        if (!parsed.success) {
            Logger.warn('[StatsPublisher] Catálogo inválido, se omite');
            return;
        }
        await this.cache.set(BOT_COMMANDS_KEY, JSON.stringify(parsed.data), BOT_COMMANDS_TTL_SECONDS);
    }
}

export default new StatsPublisher();
