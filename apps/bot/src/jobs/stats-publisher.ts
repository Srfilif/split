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
    interval!: any;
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
        const categories: any = {};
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
        const parsed = botStatsPayloadSchema.safeParse(this.statsPayload());
        if (!parsed.success) {
            Logger.warn('[StatsPublisher] Payload de stats inválido, se omite');
            return;
        }
        await this.cache.set(BOT_STATS_KEY, JSON.stringify(parsed.data), BOT_STATS_TTL_SECONDS);
    }

    async publishCommands() {
        if (!this.client || !this.cache) return;
        const parsed = botCommandsPayloadSchema.safeParse(this.commandsPayload());
        if (!parsed.success) {
            Logger.warn('[StatsPublisher] Catálogo inválido, se omite');
            return;
        }
        await this.cache.set(BOT_COMMANDS_KEY, JSON.stringify(parsed.data), BOT_COMMANDS_TTL_SECONDS);
    }
}

export default new StatsPublisher();
