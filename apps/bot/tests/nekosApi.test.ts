import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import _nekosApi from '../src/utils/nekosApi.js';
const {
    isSafeImage,
    pickSafeImage,
    dominantColorToInt,
    mapImage,
    NSFW_TAGS,
} = _nekosApi;

/** Fábrica de imágenes crudas con la forma real de la API v4 (verificada en vivo) */
function makeItem(overrides = {}) {
    return {
        id: 123,
        url: 'https://cdn.nekosapi.com/nekos-api/images/original/abc.webp',
        rating: 'safe',
        color_dominant: [201, 179, 192],
        artist_name: null,
        tags: ['girl', 'dress'],
        source_url: null,
        ...overrides,
    };
}

describe('isSafeImage', () => {
    test('acepta imágenes seguras normales', () => {
        assert.equal(isSafeImage(makeItem()), true);
    });

    test('rechaza imágenes con rating distinto de safe', () => {
        assert.equal(isSafeImage(makeItem({ rating: 'suggestive' })), false);
        assert.equal(isSafeImage(makeItem({ rating: 'borderline' })), false);
        assert.equal(isSafeImage(makeItem({ rating: 'explicit' })), false);
    });

    test('rechaza aunque el rating diga safe si hay tags NSFW (caso real detectado)', () => {
        for (const tag of NSFW_TAGS) {
            assert.equal(isSafeImage(makeItem({ tags: ['girl', tag] })), false, `falló con tag: ${tag}`);
        }
    });

    test('rechaza items malformados', () => {
        assert.equal(isSafeImage(null), false);
        assert.equal(isSafeImage({}), false); // sin url
        assert.equal(isSafeImage(makeItem({ url: 42 })), false);
    });

    test('comparación de tags insensible a mayúsculas', () => {
        assert.equal(isSafeImage(makeItem({ tags: ['EXPOSED_GIRL_BREASTS'] })), false);
    });
});

describe('pickSafeImage', () => {
    test('elige la primera imagen segura', () => {
        const items = [
            makeItem({ tags: ['exposed_girl_breasts'] }),
            makeItem({ rating: 'suggestive' }),
            makeItem(),
        ];
        assert.equal(pickSafeImage(items).id, 123);
    });

    test('devuelve null si nada es seguro', () => {
        const items = [makeItem({ rating: 'explicit' }), makeItem({ tags: ['loli'] })];
        assert.equal(pickSafeImage(items), null);
    });

    test('devuelve null con entrada inválida', () => {
        assert.equal(pickSafeImage(null), null);
        assert.equal(pickSafeImage('no-soy-una-lista'), null);
    });
});

describe('dominantColorToInt', () => {
    test('convierte [r,g,b] a int de embed', () => {
        assert.equal(dominantColorToInt([255, 0, 0]), 0xFF0000);
        assert.equal(dominantColorToInt([201, 179, 192]), (201 << 16) + (179 << 8) + 192);
    });

    test('clampea valores fuera de rango', () => {
        assert.equal(dominantColorToInt([300, -20, 128]), (255 << 16) + (0 << 8) + 128);
    });

    test('fallback con datos inválidos', () => {
        assert.equal(dominantColorToInt(null, 0x123456), 0x123456);
        assert.equal(dominantColorToInt([1, 2], 0xABCDEF), 0xABCDEF);
        assert.equal(dominantColorToInt(undefined), 0xE91E63);
    });
});

describe('mapImage', () => {
    test('mapea la imagen cruda al formato de los comandos', () => {
        const mapped = mapImage(makeItem({
            artist_name: 'Cata',
            source_url: 'https://twitter.com/x/status/1',
        }));
        assert.equal(mapped.url, 'https://cdn.nekosapi.com/nekos-api/images/original/abc.webp');
        assert.deepEqual(mapped.tags, ['girl', 'dress']);
        assert.equal(mapped.artist, 'Cata');
        assert.equal(mapped.source, 'https://twitter.com/x/status/1');
        assert.equal(mapped.color, (201 << 16) + (179 << 8) + 192);
    });

    test('tolera campos ausentes', () => {
        const mapped = mapImage({ url: 'https://x.webp' });
        assert.deepEqual(mapped.tags, []);
        assert.equal(mapped.artist, null);
        assert.equal(mapped.source, null);
    });
});
