import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, api, isUnauthorized } from '../src/api/client';

const realFetch = globalThis.fetch;

function mockFetch(status: number, body: unknown): void {
    globalThis.fetch = (async () => ({
        ok: status >= 200 && status < 300,
        status,
        json: async () => body,
    })) as unknown as typeof fetch;
}

after(() => {
    globalThis.fetch = realFetch;
});

describe('api client', () => {
    test('200 con forma válida → datos parseados', async () => {
        mockFetch(200, { user: { id: 'u1', username: 'tester', avatar: null, globalName: 'Tester' } });
        const me = await api.me();
        assert.equal(me.user.id, 'u1');
    });

    test('401 con sobre → ApiError UNAUTHORIZED', async () => {
        mockFetch(401, { error: 'No has iniciado sesión', code: 'UNAUTHORIZED' });
        try {
            await api.me();
            assert.fail('debió lanzar');
        } catch (error) {
            assert.ok(error instanceof ApiError);
            assert.equal(error.code, 'UNAUTHORIZED');
            assert.equal(error.status, 401);
            assert.ok(isUnauthorized(error));
        }
    });

    test('400 conserva details campo a campo', async () => {
        mockFetch(400, {
            error: 'Petición inválida',
            code: 'VALIDATION_ERROR',
            details: [{ path: 'warnLimit', message: 'fallo' }],
        });
        try {
            await api.putModule('g1', 'moderation', { warnLimit: 99 });
            assert.fail('debió lanzar');
        } catch (error) {
            assert.ok(error instanceof ApiError);
            assert.equal(error.code, 'VALIDATION_ERROR');
            assert.deepEqual(error.details, [{ path: 'warnLimit', message: 'fallo' }]);
        }
    });

    test('error sin sobre → BAD_RESPONSE', async () => {
        mockFetch(502, '<html>puerta de enlace</html>');
        try {
            await api.guilds();
            assert.fail('debió lanzar');
        } catch (error) {
            assert.ok(error instanceof ApiError);
            assert.equal((error as ApiError).code, 'BAD_RESPONSE');
            assert.equal((error as ApiError).status, 502);
        }
    });

    test('fetch que lanza → NETWORK_ERROR', async () => {
        globalThis.fetch = (async () => { throw new Error('caída'); }) as unknown as typeof fetch;
        try {
            await api.me();
            assert.fail('debió lanzar');
        } catch (error) {
            assert.ok(error instanceof ApiError);
            assert.equal((error as ApiError).code, 'NETWORK_ERROR');
            assert.equal((error as ApiError).status, 0);
        }
    });

    test('200 con forma inválida → BAD_RESPONSE', async () => {
        mockFetch(200, { user: { id: 123 } });
        try {
            await api.me();
            assert.fail('debió lanzar');
        } catch (error) {
            assert.ok(error instanceof ApiError);
            assert.equal((error as ApiError).code, 'BAD_RESPONSE');
        }
    });

    test('loginUrl usa la base configurada (vacío por defecto)', () => {
        assert.equal(api.loginUrl(), '/auth/login');
    });
});
