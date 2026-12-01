import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchMee6Leaderboard, Mee6ImportError, parseMee6Page } from '../src/utils/mee6Import';

const ID = '123456789012345678';

describe('parseMee6Page', () => {
    test('convierte jugadores y recalcula el nivel con nuestra curva', () => {
        const [player] = parseMee6Page({ players: [{ id: ID, xp: 5000, level: 99, message_count: 42 }] });
        assert.equal(player?.userId, ID);
        assert.equal(player?.xp, 5000);
        assert.equal(player?.messageCount, 42);
        assert.ok((player?.level ?? 0) < 99);
    });

    test('ignora entradas inválidas', () => {
        const parsed = parseMee6Page({
            players: [{ id: 'abc', xp: 1 }, { id: ID, xp: -5 }, { id: ID, xp: 'x' }, null, { id: ID, xp: 100 }],
        });
        assert.equal(parsed.length, 1);
        assert.deepEqual(parseMee6Page(null), []);
        assert.deepEqual(parseMee6Page({ players: 'no' }), []);
    });
});

describe('fetchMee6Leaderboard', () => {
    const page = (count: number) => ({ players: Array.from({ length: count }, (_, i) => ({ id: `1234567890123456${String(i % 10)}${i % 7}`, xp: 10 })) });
    const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as Response;

    test('rechaza ids inválidos sin llamar a la red', async () => {
        await assert.rejects(() => fetchMee6Leaderboard('no-id', (async () => { throw new Error('no'); }) as never), Mee6ImportError);
    });

    test('404 y 401 indican ranking no público', async () => {
        for (const status of [401, 404]) {
            await assert.rejects(
                () => fetchMee6Leaderboard(ID, (async () => ({ ok: false, status }) as Response) as never),
                /ranking público/,
            );
        }
    });

    test('se detiene en una página incompleta', async () => {
        let calls = 0;
        const result = await fetchMee6Leaderboard(ID, (async () => { calls += 1; return ok(page(3)); }) as never);
        assert.equal(calls, 1);
        assert.ok(result.length > 0);
    });
});
