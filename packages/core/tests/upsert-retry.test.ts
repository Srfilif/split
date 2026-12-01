import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { retryOnUniqueViolation } from '../src/shared/infrastructure/upsert-retry.js';

const p2002 = () => Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });

describe('retryOnUniqueViolation', () => {
    test('reintenta una vez ante P2002 y devuelve el resultado', async () => {
        let calls = 0;
        const result = await retryOnUniqueViolation(async () => {
            calls += 1;
            if (calls === 1) throw p2002();
            return 'ok';
        });
        assert.equal(result, 'ok');
        assert.equal(calls, 2);
    });

    test('propaga errores distintos sin reintentar', async () => {
        let calls = 0;
        await assert.rejects(
            retryOnUniqueViolation(async () => {
                calls += 1;
                throw new Error('otra cosa');
            }),
            /otra cosa/,
        );
        assert.equal(calls, 1);
    });

    test('se rinde tras agotar los intentos', async () => {
        let calls = 0;
        await assert.rejects(
            retryOnUniqueViolation(async () => {
                calls += 1;
                throw p2002();
            }, 3),
        );
        assert.equal(calls, 3);
    });
});
