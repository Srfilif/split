const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { xpForLevel, totalXpForLevel, levelFromTotalXp } = require('../src/levels/domain/xp-curve');

describe('xpForLevel (XP del tramo)', () => {
    test('nivel 0 y negativos no cuestan nada', () => {
        assert.equal(xpForLevel(0), 0);
        assert.equal(xpForLevel(-5), 0);
    });

    test('valores exactos de la fórmula 5L² + 50L + 100', () => {
        assert.equal(xpForLevel(1), 155);   // 5 + 50 + 100
        assert.equal(xpForLevel(2), 220);   // 20 + 100 + 100
        assert.equal(xpForLevel(3), 295);   // 45 + 150 + 100
        assert.equal(xpForLevel(10), 1100); // 500 + 500 + 100
    });
});

describe('totalXpForLevel (XP acumulada)', () => {
    test('nivel 0 es 0', () => {
        assert.equal(totalXpForLevel(0), 0);
    });

    test('suma de tramos', () => {
        assert.equal(totalXpForLevel(1), 155);
        assert.equal(totalXpForLevel(2), 155 + 220);        // 375
        assert.equal(totalXpForLevel(3), 155 + 220 + 295);  // 670
    });

    test('consistencia: total(n) + tramo(n+1) = total(n+1)', () => {
        for (let n = 0; n <= 50; n++) {
            assert.equal(totalXpForLevel(n) + xpForLevel(n + 1), totalXpForLevel(n + 1));
        }
    });

    test('monótona creciente', () => {
        for (let n = 1; n <= 100; n++) {
            assert.ok(totalXpForLevel(n) > totalXpForLevel(n - 1));
        }
    });
});

describe('levelFromTotalXp (nivel desde XP acumulada)', () => {
    test('fronteras exactas de nivel', () => {
        assert.equal(levelFromTotalXp(0), 0);
        assert.equal(levelFromTotalXp(154), 0);   // falta 1 para nivel 1
        assert.equal(levelFromTotalXp(155), 1);   // justo el nivel 1
        assert.equal(levelFromTotalXp(374), 1);
        assert.equal(levelFromTotalXp(375), 2);
    });

    test('roundtrip: levelFromTotalXp(totalXpForLevel(n)) = n', () => {
        for (let n = 0; n <= 50; n++) {
            assert.equal(levelFromTotalXp(totalXpForLevel(n)), n);
        }
    });

    test('XP entre fronteras no adelanta el nivel', () => {
        assert.equal(levelFromTotalXp(374), 1);
        // totalXpForLevel(3) = 670, totalXpForLevel(4) = 1065 → 999 cae en nivel 3
        assert.equal(levelFromTotalXp(999), 3);
    });
});
