import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { FALLBACK_META, FALLBACK_STATS, getMeta, getStats } from '../lib/api';
import { apiUrl } from '../lib/site';

const realFetch = globalThis.fetch;
const env = process.env as Record<string, string | undefined>;
const saved = { ...env };

function mockFetch(handler: (url: string) => unknown): void {
    globalThis.fetch = (async (input: unknown) => {
        const body = handler(String(input));
        if (body === null) return { ok: false, status: 500, json: async () => null };
        return { ok: true, status: 200, json: async () => body };
    }) as unknown as typeof fetch;
}

afterEach(() => {
    globalThis.fetch = realFetch;
    for (const key of Object.keys(env)) if (!(key in saved)) delete env[key];
    Object.assign(env, saved);
});

describe('landing api', () => {
    test('getMeta y getStats parsean formas válidas', async () => {
        mockFetch((url) =>
            url.endsWith('/api/public/meta')
                ? { clientId: 'c', authEnabled: true, inviteUrl: 'https://discord.gg/x' }
                : { online: true, guilds: 10, users: 100, commands: 50, uptimeMs: 1, ping: 42 },
        );
        assert.equal((await getMeta()).clientId, 'c');
        assert.equal((await getStats()).guilds, 10);
    });

    test('con la API caída o respuestas inválidas usa los fallbacks sin lanzar', async () => {
        mockFetch(() => null);
        assert.deepEqual(await getMeta(), FALLBACK_META);
        assert.deepEqual(await getStats(), FALLBACK_STATS);
        mockFetch(() => ({ forma: 'inesperada' }));
        assert.deepEqual(await getStats(), FALLBACK_STATS);
        globalThis.fetch = (async () => {
            throw new Error('ECONNREFUSED');
        }) as unknown as typeof fetch;
        assert.deepEqual(await getMeta(), FALLBACK_META);
    });

    test('apiUrl: variable explícita, o puerto local solo en desarrollo', () => {
        env.NEXT_PUBLIC_API_URL = 'https://api.example.com';
        assert.equal(apiUrl(), 'https://api.example.com');
        delete env.NEXT_PUBLIC_API_URL;
        env.NODE_ENV = 'development';
        assert.equal(apiUrl(), 'http://localhost:3000');
        env.NODE_ENV = 'production';
        assert.equal(apiUrl(), '', 'en producción sin variable no se inventa una URL');
    });
});
