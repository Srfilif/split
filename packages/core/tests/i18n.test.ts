import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createTranslator, interpolate, missingKeys, resolveLocale } from '../src/i18n/i18n.js';

const t = createTranslator({
    es: { hello: 'Hola {name}', only_es: 'Solo español' },
    en: { hello: 'Hello {name}' },
});

describe('i18n', () => {
    test('resolveLocale reduce locales de Discord y cae al español', () => {
        assert.equal(resolveLocale('en-US'), 'en');
        assert.equal(resolveLocale('en-GB'), 'en');
        assert.equal(resolveLocale('es-ES'), 'es');
        assert.equal(resolveLocale('pt-BR'), 'es');
        assert.equal(resolveLocale(null), 'es');
        assert.equal(resolveLocale(undefined), 'es');
    });

    test('interpolate sustituye parámetros y deja los desconocidos', () => {
        assert.equal(interpolate('{a}-{b}-{c}', { a: 1, b: 'x' }), '1-x-{c}');
    });

    test('t traduce, cae al idioma por defecto y luego a la clave', () => {
        assert.equal(t('en', 'hello', { name: 'Ana' }), 'Hello Ana');
        assert.equal(t('es', 'hello', { name: 'Ana' }), 'Hola Ana');
        assert.equal(t('en', 'only_es'), 'Solo español');
        assert.equal(t('en', 'missing.key'), 'missing.key');
    });

    test('missingKeys detecta claves sin traducir', () => {
        assert.deepEqual(missingKeys({ a: '1', b: '2' }, { a: 'x' }), ['b']);
    });
});
