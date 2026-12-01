import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import _durationParser from '../src/utils/durationParser.js';
const { parseDuration, MAX_DURATION_SECONDS } = _durationParser;

describe('parseDuration — casos válidos', () => {
    test('minutos simples', () => {
        assert.equal(parseDuration('90m'), 5400);
        assert.equal(parseDuration('1m'), 60);
    });

    test('horas simples', () => {
        assert.equal(parseDuration('2h'), 7200);
        assert.equal(parseDuration('24h'), 86400);
    });

    test('días', () => {
        assert.equal(parseDuration('3d'), 259200);
    });

    test('semanas', () => {
        assert.equal(parseDuration('1w'), 604800);
    });

    test('segundos', () => {
        assert.equal(parseDuration('10s'), 10);
    });

    test('compuesto con espacios: 1d 12h', () => {
        assert.equal(parseDuration('1d 12h'), 129600);
    });

    test('compuesto pegado: 3d2h15m', () => {
        // 3*86400 + 2*3600 + 15*60 = 267300
        assert.equal(parseDuration('3d2h15m'), 267300);
    });

    test('unidades en español', () => {
        assert.equal(parseDuration('1semana'), 604800);
        assert.equal(parseDuration('2horas'), 7200);
        assert.equal(parseDuration('3días'), 259200); // también con tilde
        assert.equal(parseDuration('5minutos'), 300);
        assert.equal(parseDuration('30segundos'), 30);
    });

    test('case-insensitive y espacios extremos', () => {
        assert.equal(parseDuration('  2H  '), 7200);
        assert.equal(parseDuration('1D'), 86400);
    });
});

describe('parseDuration — casos de rechazo (null)', () => {
    test('valores vacíos o no-string', () => {
        assert.equal(parseDuration(null), null);
        assert.equal(parseDuration(''), null);
        assert.equal(parseDuration('   '), null);
        assert.equal(parseDuration(undefined), null);
        assert.equal(parseDuration(123), null);
    });

    test('números sin unidad', () => {
        assert.equal(parseDuration('123'), null);
    });

    test('negativos', () => {
        assert.equal(parseDuration('-1d'), null);
    });

    test('basura', () => {
        assert.equal(parseDuration('abc'), null);
        assert.equal(parseDuration('1x'), null);     // unidad desconocida
        assert.equal(parseDuration('d'), null);      // unidad sin número
        assert.equal(parseDuration('1d;rm -rf'), null);
    });

    test('cero y valores inválidos', () => {
        assert.equal(parseDuration('0d'), null); // value <= 0 se rechaza
    });
});

describe('MAX_DURATION_SECONDS', () => {
    test('es 30 días', () => {
        assert.equal(MAX_DURATION_SECONDS, 30 * 86400);
    });
});
