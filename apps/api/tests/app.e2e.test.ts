// E2E sin red ni BD: OAuth, presencia del bot y repo van con dobles;
// sesiones/estados son los reales en memoria. Sin listen TCP (inyección).
process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/db';

import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { INestApplication } from '@nestjs/common';
import { BOT_COMMANDS_KEY, BOT_STATS_KEY } from '@split/contracts';
import type { MemoryCache } from '@split/core';
import { MODERATION_CONFIG_REPO } from '../src/guilds/moderation/moderation.service.js';
import { FakeModerationConfigRepo, Jar, createTestApp } from './e2e-setup.js';
import type { Dispatch, PrismaDouble } from './e2e-setup.js';

describe('API e2e', () => {
    let app: INestApplication;
    let dispatch: Dispatch;
    let prisma: PrismaDouble;
    let cache: MemoryCache;

    before(async () => {
        const moderation = new FakeModerationConfigRepo();
        moderation.seed('g1', { warnLimit: 3, autoAction: 'TIMEOUT', autoDuration: 600 });
        const testApp = await createTestApp([{ token: MODERATION_CONFIG_REPO, value: moderation }]);
        app = testApp.app;
        dispatch = testApp.dispatch;
        prisma = testApp.prisma;
        cache = testApp.cache;
    });

    after(async () => {
        await app.close();
    });

    test('GET /health y /ready', async () => {
        const jar = new Jar(dispatch);
        assert.deepEqual((await jar.request({ url: '/health' })).json(), { ok: true });
        assert.equal((await jar.request({ url: '/ready' })).statusCode, 200);
        prisma.failReady = true;
        const down = await jar.request({ url: '/ready' });
        assert.equal(down.statusCode, 503);
        assert.deepEqual(down.json(), { ready: false });
        prisma.failReady = false;
    });

    test('GET /api/public/* (stats offline hasta la fase 6)', async () => {
        const jar = new Jar(dispatch);
        const meta = (await jar.request({ url: '/api/public/meta' })).json() as Record<string, unknown>;
        assert.equal(meta.clientId, 'test-client');
        assert.equal(meta.authEnabled, true);
        assert.ok((meta.inviteUrl as string).includes('client_id=test-client'));

        const stats = await jar.request({ url: '/api/public/stats' });
        const body = stats.json() as Record<string, unknown>;
        assert.equal(body.online, false);
        assert.equal(body.guilds, 0);
        assert.equal(body.ping, null);
        assert.ok(!('commandsExecuted' in body));

        assert.deepEqual((await jar.request({ url: '/api/public/commands' })).json(), { categories: {} });
    });

    test('GET /api/public/* sirve lo publicado por el bot', async () => {
        await cache.set(BOT_STATS_KEY, JSON.stringify({
            online: true, guilds: 7, users: 70, commands: 9, uptimeMs: 1000, ping: 41, at: Date.now(),
        }));
        await cache.set(BOT_COMMANDS_KEY, JSON.stringify({
            categories: { general: [{ name: 'ping', description: 'pong' }] },
        }));
        const jar = new Jar(dispatch);
        const stats = await jar.request({ url: '/api/public/stats' });
        assert.deepEqual(stats.json(), {
            online: true, guilds: 7, users: 70, commands: 9, uptimeMs: 1000, ping: 41,
        });
        const commands = await jar.request({ url: '/api/public/commands' });
        assert.deepEqual(commands.json(), { categories: { general: [{ name: 'ping', description: 'pong' }] } });
    });

    test('rutas desconocidas devuelven sobre NOT_FOUND', async () => {
        const jar = new Jar(dispatch);
        const res = await jar.request({ url: '/ruta-inexistente' });
        assert.equal(res.statusCode, 404);
        assert.equal((res.json() as { code: string }).code, 'NOT_FOUND');
    });

    describe('flujo auth + moderation', () => {
        test('login → callback → me → guilds → logout', async () => {
            const agent = new Jar(dispatch);

            const login = await agent.request({ url: '/auth/login' });
            assert.equal(login.statusCode, 302);
            const location = new URL(login.headers.location as string);
            assert.equal(location.hostname, 'discord.com');
            assert.equal(location.searchParams.get('client_id'), 'test-client');
            assert.equal(
                location.searchParams.get('redirect_uri'),
                'http://localhost:3399/auth/callback',
            );
            const state = location.searchParams.get('state');
            assert.ok(state);

            const noState = await agent.request({ url: '/auth/callback?code=abc' });
            assert.equal(noState.statusCode, 400);
            assert.equal((noState.json() as { code: string }).code, 'VALIDATION_ERROR');

            const callback = await agent.request({ url: `/auth/callback?code=codigo-valido&state=${state}` });
            assert.equal(callback.statusCode, 302);
            assert.equal(callback.headers.location, 'http://localhost:5173/dashboard');

            const me = await agent.request({ url: '/auth/me' });
            assert.equal(me.statusCode, 200);
            assert.equal((me.json() as { user: { id: string } }).user.id, 'u1');

            const get = await agent.request({ url: '/api/guilds/g1/moderation' });
            assert.equal(get.statusCode, 200);
            assert.deepEqual(get.json(), {
                module: 'moderation',
                config: { warnLimit: 3, autoAction: 'TIMEOUT', autoDuration: 600 },
            });

            const put = await agent.request({ url: '/api/guilds/g1/moderation', method: 'PUT', payload: { warnLimit: 5 } });
            assert.equal(put.statusCode, 200);
            assert.equal((put.json() as { config: { warnLimit: number } }).config.warnLimit, 5);
            const reread = await agent.request({ url: '/api/guilds/g1/moderation' });
            assert.equal((reread.json() as { config: { warnLimit: number } }).config.warnLimit, 5);

            const invalid = await agent.request({ url: '/api/guilds/g1/moderation', method: 'PUT', payload: { warnLimit: 99 } });
            assert.equal(invalid.statusCode, 400);
            assert.equal((invalid.json() as { code: string }).code, 'VALIDATION_ERROR');
            assert.equal((invalid.json() as { details: Array<{ path: string }> }).details[0]?.path, 'warnLimit');

            await agent.request({ url: '/api/guilds/g1/moderation', method: 'PUT', payload: {} });

            await agent.request({ url: '/api/guilds/g2/moderation' })
                .then((res) => {
                    assert.equal(res.statusCode, 403);
                    assert.equal((res.json() as { code: string }).code, 'FORBIDDEN');
                });
            await agent.request({ url: '/api/guilds/g9/moderation' })
                .then((res) => {
                    assert.equal(res.statusCode, 404);
                    assert.equal((res.json() as { code: string }).code, 'NOT_FOUND');
                });

            const logout = await agent.request({ url: '/auth/logout', method: 'POST' });
            assert.equal(logout.statusCode, 200);
            assert.deepEqual(logout.json(), { ok: true });
            const afterLogout = await agent.request({ url: '/auth/me' });
            assert.equal(afterLogout.statusCode, 401);
            assert.equal((afterLogout.json() as { code: string }).code, 'UNAUTHORIZED');
        });

        test('sin cookie → 401', async () => {
            const jar = new Jar(dispatch);
            const res = await jar.request({ url: '/api/guilds/g1/moderation' });
            assert.equal(res.statusCode, 401);
            assert.equal((res.json() as { code: string }).code, 'UNAUTHORIZED');
        });
    });
});
