import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
    ChallengeTracker,
    accountAgeDays,
    daysUntilEligible,
    generateCaptchaCode,
    matchesAnswer,
    normalizeAnswer,
} from '../src/verification/domain/verification-rules.js';

const NOW = new Date('2026-12-10T00:00:00Z');
const daysAgo = (days: number): Date => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);

describe('antigüedad de cuenta', () => {
    test('días enteros y días que faltan', () => {
        assert.equal(accountAgeDays(daysAgo(10.9), NOW), 10);
        assert.equal(daysUntilEligible(daysAgo(3), 7, NOW), 4);
        assert.equal(daysUntilEligible(daysAgo(7), 7, NOW), 0);
        assert.equal(daysUntilEligible(daysAgo(0), 0, NOW), 0);
        assert.equal(accountAgeDays(new Date('2027-01-01'), NOW), 0, 'una fecha futura no da negativos');
    });
});

describe('respuestas', () => {
    test('normaliza tildes, signos, mayúsculas y espacios', () => {
        assert.equal(normalizeAnswer('  ¡Hóla,   MUNDO! '), 'hola mundo');
        assert.ok(matchesAnswer('ACEPTO las reglas.', ['acepto las reglas', 'sí']));
        assert.ok(matchesAnswer('si', ['Sí']));
        assert.ok(!matchesAnswer('', ['']), 'una respuesta vacía nunca vale');
        assert.ok(!matchesAnswer('otra cosa', ['acepto']));
    });
});

describe('captcha', () => {
    test('el código evita caracteres ambiguos y tiene la longitud pedida', () => {
        for (let i = 0; i < 200; i++) assert.match(generateCaptchaCode(6), /^[A-HJKMNP-Z2-9]{6}$/);
    });
});

describe('ChallengeTracker', () => {
    const exact = (given: string, expected: string): boolean => given.trim().toUpperCase() === expected;

    test('acierta, caduca y se consume', () => {
        let now = 0;
        const tracker = new ChallengeTracker(1000, () => now);
        assert.deepEqual(tracker.attempt('u', 'X', 3, exact), { ok: false, reason: 'NO_CHALLENGE', attemptsLeft: 0 });
        tracker.create('u', 'ABC12');
        assert.ok(tracker.has('u'));
        assert.deepEqual(tracker.attempt('u', ' abc12 ', 3, exact), { ok: true });
        assert.ok(!tracker.has('u'), 'un reto acertado no se reutiliza');
        tracker.create('u', 'ABC12');
        now = 2000;
        assert.deepEqual(tracker.attempt('u', 'ABC12', 3, exact), { ok: false, reason: 'EXPIRED', attemptsLeft: 0 });
    });

    test('cuenta los intentos y bloquea al agotarlos aunque luego acierte', () => {
        const tracker = new ChallengeTracker(60_000, () => 0);
        tracker.create('u', 'ABC12');
        assert.deepEqual(tracker.attempt('u', 'mal', 2, exact), { ok: false, reason: 'WRONG', attemptsLeft: 1 });
        assert.deepEqual(tracker.attempt('u', 'mal', 2, exact), { ok: false, reason: 'LOCKED', attemptsLeft: 0 });
        assert.deepEqual(tracker.attempt('u', 'ABC12', 2, exact), { ok: false, reason: 'LOCKED', attemptsLeft: 0 });
    });

    test('los retos de usuarios distintos no se mezclan', () => {
        const tracker = new ChallengeTracker(60_000, () => 0);
        tracker.create('a', 'AAAAA');
        tracker.create('b', 'BBBBB');
        assert.equal(tracker.attempt('a', 'BBBBB', 3, exact).ok, false);
        assert.equal(tracker.attempt('b', 'BBBBB', 3, exact).ok, true);
    });
});

describe('ChallengeTracker.peek', () => {
    test('devuelve el reto activo y null al caducar', () => {
        let now = 0;
        const tracker = new ChallengeTracker(1000, () => now);
        assert.equal(tracker.peek('u'), null);
        tracker.create('u', 'ABC12');
        assert.equal(tracker.peek('u')?.code, 'ABC12');
        now = 1500;
        assert.equal(tracker.peek('u'), null);
    });
});
