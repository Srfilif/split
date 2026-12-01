import type { RedisKeyCommands } from './redis.js';
import type { ICache } from './cache.js';

export class RedisCache implements ICache {
    private readonly client: RedisKeyCommands;

    public constructor(client: RedisKeyCommands) {
        this.client = client;
    }

    public get(key: string): Promise<string | null> {
        return this.client.get(key);
    }

    public async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
        if (ttlSeconds === undefined) await this.client.set(key, value);
        else await this.client.setex(key, ttlSeconds, value);
    }

    public async del(key: string): Promise<void> {
        await this.client.del(key);
    }

    public take(key: string): Promise<string | null> {
        return this.client.getdel(key);
    }
}
