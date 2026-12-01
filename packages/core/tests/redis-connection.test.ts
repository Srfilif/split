import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { closeRedisConnection, createRedisConnection } from '../src/cache/redis.js';
import type { RedisKeyCommands } from '../src/cache/redis.js';

describe('createRedisConnection', () => {
    test('falla rápido sin Redis y expone quit', async () => {
        const client = createRedisConnection('redis://localhost:6379');
        const options = (client as unknown as { options: { maxRetriesPerRequest: unknown; enableOfflineQueue: boolean } }).options;
        assert.equal(options.maxRetriesPerRequest, null);
        assert.equal(options.enableOfflineQueue, false);
        (client as unknown as { disconnect(): void }).disconnect();
    });
});

describe('closeRedisConnection', () => {
    test('cierra con quit rápido', async () => {
        const calls: string[] = [];
        const fake = {
            quit: async () => { calls.push('quit'); },
            disconnect: () => { calls.push('disconnect'); },
        } as unknown as RedisKeyCommands;
        await closeRedisConnection(fake, 50);
        assert.deepEqual(calls, ['quit', 'disconnect']);
    });

    test('quit colgado → timeout y disconnect forzoso', async () => {
        let disconnected = false;
        const fake = {
            quit: () => new Promise<unknown>(() => {
                // Nunca resuelve: simula quit() colgado.
            }),
            disconnect: () => { disconnected = true; },
        } as unknown as RedisKeyCommands;
        await closeRedisConnection(fake, 10);
        assert.equal(disconnected, true);
    });
});
