import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import en from '../messages/en.json';
import es from '../messages/es.json';
import { defaultLocale, format, getDictionary, isLocale, localePath, locales, switchLocalePath } from '../lib/i18n';

/** Estructura de un valor: claves de los objetos y longitud de las listas, sin mirar los textos. */
function shape(value: unknown, path = ''): string[] {
    if (Array.isArray(value)) return [`${path}[${value.length}]`, ...value.flatMap((item, index) => shape(item, `${path}[${index}]`))];
    if (value !== null && typeof value === 'object') {
        return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => shape(child, path ? `${path}.${key}` : key));
    }
    return [path];
}

function strings(value: unknown): string[] {
    if (typeof value === 'string') return [value];
    if (Array.isArray(value)) return value.flatMap(strings);
    if (value !== null && typeof value === 'object') return Object.values(value as Record<string, unknown>).flatMap(strings);
    return [];
}

describe('diccionarios', () => {
    test('es y en tienen exactamente las mismas claves y el mismo número de elementos por lista', () => {
        assert.deepEqual(shape(en), shape(es));
    });

    test('ningún texto está vacío', () => {
        for (const [name, dictionary] of Object.entries({ es, en })) {
            const empty = strings(dictionary).filter((text) => text.trim() === '');
            assert.equal(empty.length, 0, `${name}: hay textos vacíos`);
        }
    });

    test('los textos con {count} conservan el marcador en ambos idiomas', () => {
        assert.ok(es.commandsPage.results.includes('{count}'));
        assert.ok(en.commandsPage.results.includes('{count}'));
    });

    test('no menciona a KorxTeam en ningún idioma', () => {
        for (const text of [...strings(es), ...strings(en)]) assert.ok(!/korx/i.test(text), text);
    });

    test('el creador aparece con su nombre en ambos idiomas', () => {
        assert.match(es.creator.title, /SrFilif/);
        assert.match(en.creator.title, /SrFilif/);
    });
});

describe('helpers de idioma', () => {
    test('isLocale y diccionario por idioma', () => {
        assert.deepEqual([...locales], ['es', 'en']);
        assert.equal(defaultLocale, 'es');
        assert.ok(isLocale('en') && !isLocale('fr') && !isLocale(''));
        assert.equal(getDictionary('en').hero.title, 'Split the work.');
    });

    test('localePath añade prefijo y barra final', () => {
        assert.equal(localePath('es'), '/es/');
        assert.equal(localePath('en', 'commands'), '/en/commands/');
        assert.equal(localePath('en', '/features/tickets/'), '/en/features/tickets/');
    });

    test('switchLocalePath conserva la página y cambia solo el idioma', () => {
        assert.equal(switchLocalePath('/es/features/tickets/', 'en'), '/en/features/tickets/');
        assert.equal(switchLocalePath('/en/', 'es'), '/es/');
        assert.equal(switchLocalePath('/commands/', 'en'), '/en/commands/');
    });

    test('format sustituye marcadores y deja los desconocidos', () => {
        assert.equal(format('{count} comandos', { count: 116 }), '116 comandos');
        assert.equal(format('{a} y {b}', { a: 1 }), '1 y {b}');
    });
});
