import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
    BOT_COMMANDS_KEY,
    BOT_COMMANDS_TTL_SECONDS,
    BOT_STATS_KEY,
    BOT_STATS_TTL_SECONDS,
    botStatsPayloadSchema,
    publicStatsSchema,
} from '../src/index.js';

describe('jobs (canal bot→API)', () => {
    test('claves y TTLs definidos', () => {
        assert.equal(BOT_STATS_KEY, 'split:bot:stats');
        assert.equal(BOT_COMMANDS_KEY, 'split:bot:commands');
        assert.ok(BOT_STATS_TTL_SECONDS > 0);
        assert.ok(BOT_COMMANDS_TTL_SECONDS > BOT_STATS_TTL_SECONDS);
    });

    test('payload de stats válido', () => {
        const payload = botStatsPayloadSchema.parse({
            online: true, guilds: 10, users: 100, commands: 50, uptimeMs: 1000, ping: 42, at: 1700000000000,
        });
        assert.equal(payload.guilds, 10);
        assert.equal(payload.at, 1700000000000);
        assert.equal(botStatsPayloadSchema.safeParse({ online: true }).success, false);
    });

    test('la API sirve el payload pasando por publicStatsSchema (suelta `at`)', () => {
        const served = publicStatsSchema.parse({
            online: true, guilds: 1, users: 2, commands: 3, uptimeMs: 4, ping: null, at: 5,
        });
        assert.deepEqual(served, { online: true, guilds: 1, users: 2, commands: 3, uptimeMs: 4, ping: null });
    });
});
