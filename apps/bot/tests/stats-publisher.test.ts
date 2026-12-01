import './setup-env.js';
// Sin logs a archivo durante los tests

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryCache } from '@split/core';
import { BOT_COMMANDS_KEY, BOT_STATS_KEY } from '@split/contracts';
import StatsPublisher from '../src/jobs/stats-publisher.js';

function fakeClient() {
    return {
        guilds: { cache: new Map([['g1', {}], ['g2', {}]]) },
        users: { cache: new Map([['u1', {}]]) },
        commands: new Map([
            ['ping', { category: 'general', data: { name: 'ping', description: 'pong' } }],
            ['ban', { category: 'moderation', data: { name: 'ban', description: '' } }],
        ]),
        getStats: () => ({ uptime: { total: 123 }, ping: 42, commandsExecuted: 7 }),
    };
}

describe('StatsPublisher', () => {
    test('publica stats y catálogo con TTL', async () => {
        const cache = new MemoryCache();
        StatsPublisher.start(fakeClient(), cache);
        try {
            await StatsPublisher.publishStats();
            await StatsPublisher.publishCommands();
            const stats = JSON.parse((await cache.get(BOT_STATS_KEY))!);
            assert.equal(stats.online, true);
            assert.equal(stats.guilds, 2);
            assert.equal(stats.users, 1);
            assert.equal(stats.commands, 2);
            assert.equal(stats.uptimeMs, 123);
            assert.equal(stats.ping, 42);
            assert.equal(stats.commandsExecuted, 7);
            assert.equal(typeof stats.at, 'number');
            const catalog = JSON.parse((await cache.get(BOT_COMMANDS_KEY))!);
            assert.deepEqual(Object.keys(catalog.categories).sort(), ['general', 'moderation']);
            assert.deepEqual(catalog.categories.general, [{ name: 'ping', description: 'pong' }]);
        } finally {
            StatsPublisher.stop();
        }
    });

    test('sin getStats usa fallbacks y no rompe', async () => {
        const cache = new MemoryCache();
        const client = fakeClient();
        Reflect.deleteProperty(client, 'getStats');
        StatsPublisher.start(client, cache);
        try {
            await StatsPublisher.publishStats();
            const stats = JSON.parse((await cache.get(BOT_STATS_KEY))!);
            assert.equal(stats.uptimeMs, 0);
            assert.equal(stats.ping, null);
            assert.equal(stats.commandsExecuted, 0);
        } finally {
            StatsPublisher.stop();
        }
    });
});
