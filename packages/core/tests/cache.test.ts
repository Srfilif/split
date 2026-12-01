import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryCache } from '../src/cache/cache.js';
import { RedisCache } from '../src/cache/redis-cache.js';
import type { RedisKeyCommands } from '../src/cache/redis.js';

class FakeRedis implements RedisKeyCommands {
    public readonly calls: Array<{ cmd: string; args: unknown[] }> = [];
    public readonly strings = new Map<string, string>();

    public async get(key: string): Promise<string | null> {
        this.calls.push({ cmd: 'get', args: [key] });
        return this.strings.get(key) ?? null;
    }

    public async set(key: string, value: string): Promise<unknown> {
        this.calls.push({ cmd: 'set', args: [key, value] });
        this.strings.set(key, value);
        return 'OK';
    }

    public async setex(key: string, seconds: number, value: string): Promise<unknown> {
        this.calls.push({ cmd: 'setex', args: [key, seconds, value] });
        this.strings.set(key, value);
        return 'OK';
    }

    public async del(...keys: string[]): Promise<number> {
        this.calls.push({ cmd: 'del', args: keys });
        let removed = 0;
        for (const key of keys) {
            if (this.strings.delete(key)) removed += 1;
        }
        return removed;
    }

    public async getdel(key: string): Promise<string | null> {
        this.calls.push({ cmd: 'getdel', args: [key] });
        const value = this.strings.get(key) ?? null;
        this.strings.delete(key);
        return value;
    }

    public async expire(): Promise<unknown> {
        return 1;
    }

    public async zadd(): Promise<unknown> {
        return 1;
    }

    public async zremrangebyscore(): Promise<unknown> {
        return 0;
    }

    public async zcard(): Promise<number> {
        return 0;
    }

    public async quit(): Promise<unknown> {
        return 'OK';
    }

    public disconnect(): void {
        // Nada que cerrar.
    }
}

describe('MemoryCache', () => {
    test('set/get/del/take', async () => {
        const cache = new MemoryCache();
        assert.equal(await cache.get('a'), null);
        await cache.set('a', '1');
        assert.equal(await cache.get('a'), '1');
        assert.equal(await cache.take('a'), '1');
        assert.equal(await cache.get('a'), null);
        await cache.set('b', '2');
        await cache.del('b');
        assert.equal(await cache.get('b'), null);
    });

    test('TTL caduca (sin esperas: ttl negativo ya expiró)', async () => {
        const cache = new MemoryCache();
        await cache.set('x', '1', -1);
        assert.equal(await cache.get('x'), null);
        await cache.set('y', '1', 60);
        assert.equal(await cache.get('y'), '1');
    });
});

describe('RedisCache', () => {
    test('mapea a comandos string (setex con TTL)', async () => {
        const client = new FakeRedis();
        const cache = new RedisCache(client);
        await cache.set('a', '1');
        await cache.set('b', '2', 90);
        assert.deepEqual(client.calls, [
            { cmd: 'set', args: ['a', '1'] },
            { cmd: 'setex', args: ['b', 90, '2'] },
        ]);
        assert.equal(await cache.get('a'), '1');
        assert.equal(await cache.take('b'), '2');
        assert.equal(await cache.get('b'), null);
        await cache.del('a');
        assert.equal(await cache.get('a'), null);
    });
});
