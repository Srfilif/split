import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { brand, contrastRatio, embedColorInt } from '../src/index.js';

const { colors } = brand;

describe('tokens de marca', () => {
    test('todos los colores son hex de 6 dígitos', () => {
        const hexes: string[] = [];
        const walk = (value: unknown): void => {
            if (typeof value === 'string' && value.startsWith('#')) hexes.push(value);
            else if (typeof value === 'object' && value !== null) Object.values(value).forEach(walk);
        };
        walk(colors);
        walk(brand.discordEmbeds);
        assert.ok(hexes.length > 20);
        for (const hex of hexes) assert.match(hex, /^#[0-9A-Fa-f]{6}$/, hex);
    });

    test('embedColorInt convierte y rechaza valores inválidos', () => {
        assert.equal(embedColorInt('#7C5CFF'), 0x7c5cff);
        assert.equal(embedColorInt('22D3EE'), 0x22d3ee);
        assert.throws(() => embedColorInt('#12'));
    });

    test('contrastRatio: blanco/negro = 21 y es simétrico', () => {
        assert.ok(Math.abs(contrastRatio('#FFFFFF', '#000000') - 21) < 0.01);
        assert.equal(contrastRatio('#7C5CFF', '#0B0D17'), contrastRatio('#0B0D17', '#7C5CFF'));
    });
});

describe('accesibilidad (WCAG)', () => {
    test('texto sobre fondos oscuros cumple AA (4.5:1)', () => {
        for (const bg of [colors.ink[900], colors.ink[800], colors.ink[700]]) {
            assert.ok(contrastRatio(colors.text.primary, bg) >= 4.5, `primary sobre ${bg}`);
            assert.ok(contrastRatio(colors.text.muted, bg) >= 4.5, `muted sobre ${bg}`);
        }
    });

    test('texto blanco sobre el botón violeta cumple AA', () => {
        assert.ok(contrastRatio('#FFFFFF', colors.violet[600]) >= 4.5);
    });

    test('colores de acento y semánticos son legibles sobre el fondo (≥ 3:1 para UI)', () => {
        for (const accent of [colors.violet[500], colors.violet[300], colors.cyan[500], ...Object.values(colors.semantic)]) {
            assert.ok(contrastRatio(accent, colors.ink[900]) >= 3, accent);
        }
    });

    test('texto oscuro sobre fondo claro cumple AA', () => {
        assert.ok(contrastRatio(colors.text.onLight, colors.violet[100]) >= 4.5);
    });
});
