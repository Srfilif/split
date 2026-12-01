import { Inject, Injectable, Logger } from '@nestjs/common';
import { BOT_STATS_KEY, publicStatsSchema } from '@split/contracts';
import type { ICache } from '@split/core';
import { CACHE } from '../redis/redis.module.js';

export const BOT_STATS = Symbol('BOT_STATS');

export interface BotStats {
    online: boolean;
    guilds: number;
    users: number;
    commands: number;
    uptimeMs: number;
    ping: number | null;
    commandsExecuted?: number;
}

export interface BotStatsProvider {
    getStats(): Promise<BotStats>;
}

const OFFLINE_STATS: BotStats = { online: false, guilds: 0, users: 0, commands: 0, uptimeMs: 0, ping: null };

/** Stats que publica el bot; sin datos o sin Redis degrada a offline. */
@Injectable()
export class RedisBotStatsProvider implements BotStatsProvider {
    private readonly cache: ICache;
    private readonly logger = new Logger(RedisBotStatsProvider.name);

    public constructor(@Inject(CACHE) cache: ICache) {
        this.cache = cache;
    }

    public async getStats(): Promise<BotStats> {
        try {
            const raw = await this.cache.get(BOT_STATS_KEY);
            if (!raw) return { ...OFFLINE_STATS };
            const parsed = publicStatsSchema.safeParse(JSON.parse(raw));
            return parsed.success ? parsed.data : { ...OFFLINE_STATS };
        } catch (error) {
            this.logger.warn(`Stats sin Redis: ${error instanceof Error ? error.message : String(error)}`);
            return { ...OFFLINE_STATS };
        }
    }
}
