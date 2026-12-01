import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryCache } from '@split/core';
import type { ICache } from '@split/core';
import { BOT_COMMANDS_KEY, BOT_STATS_KEY } from '@split/contracts';
import { RedisBotStatsProvider } from '../src/public/bot-stats.js';
import { RedisCommandCatalog } from '../src/public/command-catalog.js';

const OFFLINE = { online: false, guilds: 0, users: 0, commands: 0, uptimeMs: 0, ping: null };

function throwingCache(): ICache {
    return {
        get: async (): Promise<string | null> => { throw new Error('redis caído'); },
        set: async (): Promise<void> => undefined,
        del: async (): Promise<void> => undefined,
        take: async (): Promise<string | null> => null,
    };
}

describe('RedisBotStatsProvider', () => {
    test('publica lo cacheado sin `at`; sin datos degrada a offline', async () => {
        const cache = new MemoryCache();
        const provider = new RedisBotStatsProvider(cache);
        assert.deepEqual(await provider.getStats(), OFFLINE);
        await cache.set(BOT_STATS_KEY, JSON.stringify({
            online: true, guilds: 7, users: 70, commands: 9, uptimeMs: 1000, ping: 41, at: 1,
        }));
        assert.deepEqual(await provider.getStats(), {
            online: true, guilds: 7, users: 70, commands: 9, uptimeMs: 1000, ping: 41,
        });
    });

    test('JSON corrupto o Redis caído → offline', async () => {
        const cache = new MemoryCache();
        await cache.set(BOT_STATS_KEY, 'basura');
        assert.deepEqual(await new RedisBotStatsProvider(cache).getStats(), OFFLINE);
        assert.deepEqual(await new RedisBotStatsProvider(throwingCache()).getStats(), OFFLINE);
    });
});

describe('RedisCommandCatalog', () => {
    test('sirve categorías; sin datos o error → vacío', async () => {
        const cache = new MemoryCache();
        const catalog = new RedisCommandCatalog(cache);
        assert.deepEqual(await catalog.getCategories(), {});
        await cache.set(BOT_COMMANDS_KEY, JSON.stringify({ categories: { general: [{ name: 'ping', description: 'pong' }] } }));
        assert.deepEqual(await catalog.getCategories(), { general: [{ name: 'ping', description: 'pong' }] });
        assert.deepEqual(await new RedisCommandCatalog(throwingCache()).getCategories(), {});
    });
});
