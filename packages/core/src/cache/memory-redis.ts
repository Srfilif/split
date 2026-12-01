import type { RedisKeyCommands } from './redis.js';

/**
 * Sustituto en memoria de Redis para desarrollo local sin Docker.
 * shortcut: un solo proceso y sin persistencia; en producción se usa Redis real.
 */
export class MemoryRedis implements RedisKeyCommands {
    private readonly values = new Map<string, { value: string; expiresAt: number | null }>();
    private readonly zsets = new Map<string, Map<string, number>>();

    private live(key: string): string | null {
        const entry = this.values.get(key);
        if (!entry) return null;
        if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
            this.values.delete(key);
            return null;
        }
        return entry.value;
    }

    public async get(key: string): Promise<string | null> {
        return this.live(key);
    }

    public async set(key: string, value: string): Promise<unknown> {
        this.values.set(key, { value, expiresAt: null });
        return 'OK';
    }

    public async setex(key: string, seconds: number, value: string): Promise<unknown> {
        this.values.set(key, { value, expiresAt: Date.now() + seconds * 1000 });
        return 'OK';
    }

    public async del(...keys: string[]): Promise<number> {
        let removed = 0;
        for (const key of keys) {
            if (this.values.delete(key)) removed += 1;
            if (this.zsets.delete(key)) removed += 1;
        }
        return removed;
    }

    public async getdel(key: string): Promise<string | null> {
        const value = this.live(key);
        this.values.delete(key);
        return value;
    }

    public async expire(key: string, seconds: number): Promise<unknown> {
        const entry = this.values.get(key);
        if (entry) entry.expiresAt = Date.now() + seconds * 1000;
        return entry ? 1 : 0;
    }

    public async zadd(key: string, score: number, member: string): Promise<unknown> {
        const set = this.zsets.get(key) ?? new Map<string, number>();
        set.set(member, score);
        this.zsets.set(key, set);
        return 1;
    }

    public async zremrangebyscore(key: string, min: number, max: number): Promise<unknown> {
        const set = this.zsets.get(key);
        if (!set) return 0;
        let removed = 0;
        for (const [member, score] of set) {
            if (score >= min && score <= max) {
                set.delete(member);
                removed += 1;
            }
        }
        return removed;
    }

    public async zcard(key: string): Promise<number> {
        return this.zsets.get(key)?.size ?? 0;
    }

    public async quit(): Promise<unknown> {
        return 'OK';
    }

    public disconnect(): void {}
}
