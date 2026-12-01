import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createUtilitiesModule } from '../src/utilities/utilities-module.js';
import type { FetchLike } from '../src/utilities/infrastructure/http/http-providers.js';
import { describeWeather, normalizeCurrency, roundMoney, truncateUtilityText } from '../src/utilities/domain/rules.js';

type Route = { status?: number; body?: unknown } | Error;

/** fetch falso: devuelve la primera respuesta cuyo patrón coincida con la URL. */
function fakeFetch(routes: Array<[RegExp, Route]>): { fetch: FetchLike; urls: string[] } {
    const urls: string[] = [];
    const fetch: FetchLike = async (url) => {
        urls.push(url);
        const hit = routes.find(([pattern]) => pattern.test(url));
        if (!hit) return { ok: false, status: 404, json: async () => ({}) };
        const route = hit[1];
        if (route instanceof Error) throw route;
        const status = route.status ?? 200;
        return { ok: status < 400, status, json: async () => route.body ?? {} };
    };
    return { fetch, urls };
}

describe('reglas de utilidades', () => {
    test('normalizeCurrency y roundMoney', () => {
        assert.equal(normalizeCurrency(' usd '), 'USD');
        assert.equal(normalizeCurrency('dólar'), null);
        assert.equal(roundMoney(1.23456), 1.23);
        assert.equal(roundMoney(0.00001234), 0.000012);
    });

    test('describeWeather traduce y tiene respaldo', () => {
        assert.deepEqual(describeWeather(0, 'es'), { text: 'Despejado', emoji: '☀️' });
        assert.equal(describeWeather(95, 'en').text, 'Thunderstorm');
        assert.equal(describeWeather(12345, 'es').text, 'Desconocido');
    });

    test('truncateUtilityText respeta palabras', () => {
        assert.equal(truncateUtilityText('hola mundo', 50), 'hola mundo');
        assert.equal(truncateUtilityText('uno dos tres cuatro cinco', 14), 'uno dos tres…');
    });
});

describe('clima', () => {
    const geo = { results: [{ name: 'Bogotá', country: 'Colombia', latitude: 4.6, longitude: -74.1 }] };
    const forecast = {
        current: { temperature_2m: 14.2, apparent_temperature: 13, relative_humidity_2m: 80, wind_speed_10m: 7, weather_code: 3 },
    };

    test('busca la ciudad y devuelve el clima actual', async () => {
        const { fetch } = fakeFetch([
            [/geocoding/, { body: geo }],
            [/forecast/, { body: forecast }],
        ]);
        const result = await createUtilitiesModule({ fetch }).weather.execute({ city: 'Bogota', language: 'es' });
        assert.ok(result.ok);
        assert.equal(result.value.place.name, 'Bogotá');
        assert.equal(result.value.weather.temperatureC, 14.2);
        assert.equal(result.value.weather.weatherCode, 3);
    });

    test('NOT_FOUND sin resultados, INVALID_INPUT si es muy corto, UNAVAILABLE si falla la red', async () => {
        const empty = fakeFetch([[/geocoding/, { body: {} }]]);
        const weather = createUtilitiesModule(empty).weather;
        assert.deepEqual(await weather.execute({ city: 'zzzz', language: 'es' }), { ok: false, error: 'NOT_FOUND' });
        assert.deepEqual(await weather.execute({ city: 'a', language: 'es' }), { ok: false, error: 'INVALID_INPUT' });
        const down = fakeFetch([[/geocoding/, new Error('ECONNRESET')]]);
        assert.deepEqual(await createUtilitiesModule(down).weather.execute({ city: 'Bogota', language: 'es' }), {
            ok: false,
            error: 'UNAVAILABLE',
        });
    });
});

describe('divisas', () => {
    const rates: Route = { body: { result: 'success', rates: { COP: 4000, EUR: 0.9 } } };

    test('convierte con la tasa del proveedor', async () => {
        const { fetch, urls } = fakeFetch([[/er-api/, rates]]);
        const result = await createUtilitiesModule({ fetch }).convertCurrency.execute({ amount: 10, from: 'usd', to: 'cop' });
        assert.ok(result.ok);
        assert.equal(result.value.result, 40000);
        assert.match(urls[0] ?? '', /latest\/USD$/);
    });

    test('valida entradas y divisas desconocidas', async () => {
        const { fetch } = fakeFetch([[/er-api/, rates]]);
        const uc = createUtilitiesModule({ fetch }).convertCurrency;
        assert.deepEqual(await uc.execute({ amount: -1, from: 'USD', to: 'COP' }), { ok: false, error: 'INVALID_INPUT' });
        assert.deepEqual(await uc.execute({ amount: 1, from: 'US', to: 'COP' }), { ok: false, error: 'INVALID_INPUT' });
        assert.deepEqual(await uc.execute({ amount: 1, from: 'USD', to: 'XXX' }), { ok: false, error: 'NOT_FOUND' });
    });
});

describe('cripto, diccionario y wikipedia', () => {
    test('cripto devuelve precio y variación; moneda desconocida es NOT_FOUND', async () => {
        const { fetch } = fakeFetch([[/coingecko/, { body: { bitcoin: { usd: 60000, usd_24h_change: 1.5 } } }]]);
        const uc = createUtilitiesModule({ fetch }).cryptoPrice;
        const ok = await uc.execute({ coin: 'Bitcoin', currency: 'USD' });
        assert.ok(ok.ok);
        assert.deepEqual([ok.value.price, ok.value.change24hPercent, ok.value.currency], [60000, 1.5, 'USD']);
        assert.deepEqual(await uc.execute({ coin: 'nope', currency: 'usd' }), { ok: false, error: 'NOT_FOUND' });
        assert.deepEqual(await uc.execute({ coin: '../x', currency: 'usd' }), { ok: false, error: 'INVALID_INPUT' });
    });

    test('diccionario recorta a 3 significados y 2 definiciones; 404 es NOT_FOUND', async () => {
        const entry = {
            word: 'hello',
            phonetic: 'həˈləʊ',
            meanings: Array.from({ length: 5 }, (_, i) => ({
                partOfSpeech: `p${i}`,
                definitions: [{ definition: 'a' }, { definition: 'b' }, { definition: 'c' }],
            })),
        };
        const { fetch } = fakeFetch([[/entries\/en\/hello/, { body: [entry] }]]);
        const uc = createUtilitiesModule({ fetch }).define;
        const ok = await uc.execute({ word: 'Hello', language: 'en' });
        assert.ok(ok.ok);
        assert.equal(ok.value.meanings.length, 3);
        assert.equal(ok.value.meanings[0]?.definitions.length, 2);
        assert.deepEqual(await uc.execute({ word: 'zzzz', language: 'en' }), { ok: false, error: 'NOT_FOUND' });
        assert.deepEqual(await uc.execute({ word: 'dos palabras', language: 'en' }), { ok: false, error: 'INVALID_INPUT' });
    });

    test('wikipedia devuelve el resumen y descarta páginas de desambiguación', async () => {
        const page = {
            type: 'standard',
            title: 'Colombia',
            extract: 'País de Sudamérica',
            content_urls: { desktop: { page: 'https://es.wikipedia.org/wiki/Colombia' } },
            thumbnail: { source: 'https://img/x.png' },
        };
        const { fetch } = fakeFetch([
            [/Colombia/, { body: page }],
            [/Mercurio/, { body: { ...page, type: 'disambiguation', title: 'Mercurio' } }],
        ]);
        const uc = createUtilitiesModule({ fetch }).wiki;
        const ok = await uc.execute({ query: 'Colombia', language: 'es' });
        assert.ok(ok.ok);
        assert.deepEqual([ok.value.title, ok.value.thumbnailUrl], ['Colombia', 'https://img/x.png']);
        assert.deepEqual(await uc.execute({ query: 'Mercurio', language: 'es' }), { ok: false, error: 'NOT_FOUND' });
    });
});
