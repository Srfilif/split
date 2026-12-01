import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyGuildLookup, graceDays } from '../src/services/dataRetentionService';

describe('classifyGuildLookup', () => {
    test('sin error el bot sigue dentro', () => {
        assert.equal(classifyGuildLookup(null), 'present');
    });

    test('servidor desconocido o sin acceso significa que el bot ya no está', () => {
        assert.equal(classifyGuildLookup({ code: 10004 }), 'absent');
        assert.equal(classifyGuildLookup({ code: 50001 }), 'absent');
        assert.equal(classifyGuildLookup({ status: 404 }), 'absent');
        assert.equal(classifyGuildLookup({ status: 403 }), 'absent');
    });

    test('un fallo de red, un 5xx o un límite de uso NO autoriza a borrar', () => {
        assert.equal(classifyGuildLookup(new Error('ECONNRESET')), 'unknown');
        assert.equal(classifyGuildLookup({ status: 500 }), 'unknown');
        assert.equal(classifyGuildLookup({ status: 429 }), 'unknown');
        assert.equal(classifyGuildLookup({ code: 0 }), 'unknown');
    });
});

describe('graceDays', () => {
    test('30 por defecto y acepta valores válidos de la variable', () => {
        assert.equal(graceDays({}), 30);
        assert.equal(graceDays({ GUILD_DATA_RETENTION_DAYS: '7' }), 7);
        assert.equal(graceDays({ GUILD_DATA_RETENTION_DAYS: '365' }), 365);
    });

    test('valores inválidos o peligrosos vuelven al valor por defecto', () => {
        for (const bad of ['0', '-3', '9999', 'abc', '']) assert.equal(graceDays({ GUILD_DATA_RETENTION_DAYS: bad }), 30);
    });
});
