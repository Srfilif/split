import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { env } from 'node:process';
import {
    FALLBACK_COMMANDS,
    FALLBACK_META,
    FALLBACK_STATS,
    browserApiBaseUrl,
    dashboardUrl,
    getCommands,
    getMeta,
    getStats,
} from '../lib/api';

const realFetch = globalThis.fetch;
const savedEnv = { ...env };

function mockFetch(handler: (url: string) => unknown): void {
    globalThis.fetch = (async (input: unknown) => {
        const url = String(input);
        const body = handler(url);
        if (body === null) {
            return { ok: false, status: 500, json: async () => null };
        }
        return { ok: true, status: 200, json: async () => body };
    }) as unknown as typeof fetch;
}

afterEach(() => {
    globalThis.fetch = realFetch;
    for (const key of Object.keys(env)) {
        if (!(key in savedEnv)) delete (env as Record<string, string | undefined>)[key];
    }
    Object.assign(env, savedEnv);
});

describe('landing api', () => {
    test('getMeta/getStats/getCommands parsean formas válidas', async () => {
        mockFetch((url) => {
            if (url.endsWith('/api/public/meta')) {
                return { clientId: 'c', authEnabled: true, inviteUrl: 'https://discord.gg/x' };
            }
            if (url.endsWith('/api/public/stats')) {
                return { online: true, guilds: 10, users: 100, commands: 50, uptimeMs: 1, ping: 42 };
            }
            return { categories: { general: [{ name: 'ping', description: 'pong' }] } };
        });
        assert.equal((await getMeta()).clientId, 'c');
        assert.equal((await getStats()).guilds, 10);
        assert.deepEqual(Object.keys((await getCommands()).categories), ['general']);
    });

    test('formas inválidas → fallbacks', async () => {
        mockFetch(() => ({ nonsense: true }));
        assert.deepEqual(await getMeta(), FALLBACK_META);
        assert.deepEqual(await getStats(), FALLBACK_STATS);
        assert.deepEqual(await getCommands(), FALLBACK_COMMANDS);
    });

    test('API caída (no-ok o throw) → fallbacks', async () => {
        mockFetch(() => null);
        assert.deepEqual(await getMeta(), FALLBACK_META);
        globalThis.fetch = (async () => { throw new Error('caída'); }) as unknown as typeof fetch;
        assert.deepEqual(await getStats(), FALLBACK_STATS);
    });

    test('base URL desde env con default local', async () => {
        const seen: string[] = [];
        mockFetch((url) => {
            seen.push(url);
            return { clientId: 'c', authEnabled: false, inviteUrl: null };
        });
        env.API_URL = 'https://api.ejemplo.com';
        await getMeta();
        assert.ok(seen[0]?.startsWith('https://api.ejemplo.com/api/public/meta'));
        delete env.API_URL;
        delete env.NEXT_PUBLIC_API_URL;
        await getMeta();
        assert.ok(seen[1]?.startsWith('http://localhost:3000/api/public/meta'));
    });

    test('helpers de URL del navegador', () => {
        delete env.NEXT_PUBLIC_API_URL;
        delete env.NEXT_PUBLIC_DASHBOARD_URL;
        assert.equal(browserApiBaseUrl(), '');
        assert.equal(dashboardUrl(), 'http://localhost:5173');
        env.NEXT_PUBLIC_API_URL = 'https://api.ejemplo.com';
        env.NEXT_PUBLIC_DASHBOARD_URL = 'https://dash.ejemplo.com';
        assert.equal(browserApiBaseUrl(), 'https://api.ejemplo.com');
        assert.equal(dashboardUrl(), 'https://dash.ejemplo.com');
    });
});
