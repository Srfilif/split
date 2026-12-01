import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryCache } from '@split/core';
import { RedisSessionStore } from '../src/auth/session-store.js';
import { RedisStateStore } from '../src/auth/state-store.js';

const USER = { id: 'u1', username: 'tester', avatar: null, globalName: 'Tester' };

describe('RedisSessionStore', () => {
    test('create/get roundtrip con usuario y tokens', async () => {
        const store = new RedisSessionStore(new MemoryCache());
        const sid = await store.create({ accessToken: 'a', refreshToken: 'r', expiresIn: 3600, user: USER });
        const session = await store.get(sid);
        assert.equal(session?.user.id, 'u1');
        assert.equal(session?.accessToken, 'a');
        assert.equal(session?.refreshToken, 'r');
        assert.equal(await store.get('inexistente'), null);
    });

    test('touch persiste mutaciones; destroy elimina', async () => {
        const store = new RedisSessionStore(new MemoryCache());
        const sid = await store.create({ accessToken: 'a', refreshToken: null, expiresIn: 3600, user: USER });
        const session = await store.get(sid);
        if (!session) throw new Error('sin sesión');
        session.accessToken = 'b';
        await store.touch(sid, session);
        assert.equal((await store.get(sid))?.accessToken, 'b');
        await store.destroy(sid);
        assert.equal(await store.get(sid), null);
    });

    test('JSON corrupto → null y limpieza', async () => {
        const cache = new MemoryCache();
        await cache.set('session:rota', 'no-json{{{');
        const store = new RedisSessionStore(cache);
        assert.equal(await store.get('rota'), null);
        assert.equal(await cache.get('session:rota'), null);
    });
});

describe('RedisStateStore', () => {
    test('create/consume de un solo uso', async () => {
        const store = new RedisStateStore(new MemoryCache());
        const state = await store.create('/dashboard');
        assert.deepEqual(await store.consume(state), { redirect: '/dashboard' });
        assert.equal(await store.consume(state), null);
        assert.equal(await store.consume('inexistente'), null);
    });

    test('expirado → null', async () => {
        const cache = new MemoryCache();
        await cache.set('state:viejo', JSON.stringify({ redirect: '/x' }), -1);
        const store = new RedisStateStore(cache);
        assert.equal(await store.consume('viejo'), null);
    });
});
