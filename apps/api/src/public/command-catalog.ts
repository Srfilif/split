import { Inject, Injectable, Logger } from '@nestjs/common';
import { BOT_COMMANDS_KEY, publicCommandsSchema } from '@split/contracts';
import type { ICache } from '@split/core';
import { CACHE } from '../redis/redis.module.js';

export const COMMAND_CATALOG = Symbol('COMMAND_CATALOG');

export interface CommandCatalog {
    getCategories(): Promise<Record<string, Array<{ name: string; description: string }>>>;
}

/** Catálogo que publica el bot; sin datos o sin Redis degrada a vacío. */
@Injectable()
export class RedisCommandCatalog implements CommandCatalog {
    private readonly cache: ICache;
    private readonly logger = new Logger(RedisCommandCatalog.name);

    public constructor(@Inject(CACHE) cache: ICache) {
        this.cache = cache;
    }

    public async getCategories(): Promise<Record<string, Array<{ name: string; description: string }>>> {
        try {
            const raw = await this.cache.get(BOT_COMMANDS_KEY);
            if (!raw) return {};
            const parsed = publicCommandsSchema.safeParse(JSON.parse(raw));
            return parsed.success ? parsed.data.categories : {};
        } catch (error) {
            this.logger.warn(`Catálogo sin Redis: ${error instanceof Error ? error.message : String(error)}`);
            return {};
        }
    }
}
