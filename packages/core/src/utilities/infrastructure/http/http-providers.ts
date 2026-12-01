/**
 * Adaptadores HTTP de las APIs públicas (sin clave). `fetch` se inyecta para poder testear sin red.
 */
import type {
    CryptoPriceProvider,
    CryptoQuote,
    CurrentWeather,
    DictionaryProvider,
    ExchangeRateProvider,
    Place,
    WeatherProvider,
    WikiProvider,
    WikiSummary,
    WordDefinition,
} from '../../domain/ports.js';

export type FetchLike = (
    url: string,
    init?: { headers?: Record<string, string>; signal?: AbortSignal },
) => Promise<{
    ok: boolean;
    status: number;
    json(): Promise<unknown>;
}>;

const USER_AGENT = 'split-discord-bot/1.0 (+https://github.com/srfilif/split)';
const TIMEOUT_MS = 8000;

/** GET JSON. 404 → null; otros errores HTTP lanzan. */
async function getJson(fetchImpl: FetchLike, url: string): Promise<unknown | null> {
    const res = await fetchImpl(url, {
        headers: { 'user-agent': USER_AGENT, accept: 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`HTTP ${res.status} en ${new URL(url).hostname}`);
    return res.json();
}

type Json = Record<string, unknown>;
const obj = (value: unknown): Json => (typeof value === 'object' && value !== null ? (value as Json) : {});
const str = (value: unknown): string | null => (typeof value === 'string' && value ? value : null);
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);

export class OpenMeteoWeatherProvider implements WeatherProvider {
    private readonly fetchImpl: FetchLike;

    public constructor(fetchImpl: FetchLike) {
        this.fetchImpl = fetchImpl;
    }

    public async searchPlace(query: string, language: string): Promise<Place | null> {
        const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=${language}`;
        const results = obj(await getJson(this.fetchImpl, url)).results;
        const first = obj(Array.isArray(results) ? results[0] : null);
        const latitude = num(first.latitude);
        const longitude = num(first.longitude);
        const name = str(first.name);
        if (latitude === null || longitude === null || !name) return null;
        return { name, country: str(first.country), latitude, longitude };
    }

    public async current(place: Place): Promise<CurrentWeather> {
        const params = 'temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code';
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=${params}&timezone=auto`;
        const current = obj(obj(await getJson(this.fetchImpl, url)).current);
        const temperatureC = num(current.temperature_2m);
        if (temperatureC === null) throw new Error('Respuesta de clima inválida');
        return {
            temperatureC,
            feelsLikeC: num(current.apparent_temperature) ?? temperatureC,
            humidityPercent: num(current.relative_humidity_2m) ?? 0,
            windKmh: num(current.wind_speed_10m) ?? 0,
            weatherCode: num(current.weather_code) ?? -1,
        };
    }
}

export class ErApiExchangeRateProvider implements ExchangeRateProvider {
    private readonly fetchImpl: FetchLike;

    public constructor(fetchImpl: FetchLike) {
        this.fetchImpl = fetchImpl;
    }

    public async ratesFor(base: string): Promise<Record<string, number> | null> {
        const body = obj(
            await getJson(this.fetchImpl, `https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`),
        );
        if (body.result !== 'success') return null;
        const rates: Record<string, number> = {};
        for (const [code, value] of Object.entries(obj(body.rates))) {
            const rate = num(value);
            if (rate !== null) rates[code] = rate;
        }
        return rates;
    }
}

export class CoinGeckoPriceProvider implements CryptoPriceProvider {
    private readonly fetchImpl: FetchLike;

    public constructor(fetchImpl: FetchLike) {
        this.fetchImpl = fetchImpl;
    }

    public async quote(coinId: string, vsCurrency: string): Promise<CryptoQuote | null> {
        const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(coinId)}&vs_currencies=${encodeURIComponent(vsCurrency)}&include_24hr_change=true`;
        const coin = obj(obj(await getJson(this.fetchImpl, url))[coinId]);
        const price = num(coin[vsCurrency]);
        if (price === null) return null;
        return { price, change24hPercent: num(coin[`${vsCurrency}_24h_change`]) };
    }
}

export class DictionaryApiProvider implements DictionaryProvider {
    private readonly fetchImpl: FetchLike;

    public constructor(fetchImpl: FetchLike) {
        this.fetchImpl = fetchImpl;
    }

    public async define(word: string, language: string): Promise<WordDefinition | null> {
        const body = await getJson(
            this.fetchImpl,
            `https://api.dictionaryapi.dev/api/v2/entries/${language}/${encodeURIComponent(word)}`,
        );
        const entry = obj(Array.isArray(body) ? body[0] : null);
        const found = str(entry.word);
        if (!found) return null;
        const meanings = (Array.isArray(entry.meanings) ? entry.meanings : []).slice(0, 3).map((m) => {
            const meaning = obj(m);
            const definitions = (Array.isArray(meaning.definitions) ? meaning.definitions : [])
                .slice(0, 2)
                .map((d) => str(obj(d).definition))
                .filter((d): d is string => d !== null);
            return { partOfSpeech: str(meaning.partOfSpeech) ?? '', definitions };
        });
        return {
            word: found,
            phonetic: str(entry.phonetic),
            meanings: meanings.filter((m) => m.definitions.length > 0),
        };
    }
}

export class WikipediaProvider implements WikiProvider {
    private readonly fetchImpl: FetchLike;

    public constructor(fetchImpl: FetchLike) {
        this.fetchImpl = fetchImpl;
    }

    public async summary(title: string, language: string): Promise<WikiSummary | null> {
        const url = `https://${language}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}?redirect=true`;
        const body = obj(await getJson(this.fetchImpl, url));
        const extract = str(body.extract);
        const resolvedTitle = str(body.title);
        if (!extract || !resolvedTitle || body.type === 'disambiguation') return null;
        const pageUrl =
            str(obj(obj(body.content_urls).desktop).page) ??
            `https://${language}.wikipedia.org/wiki/${encodeURIComponent(resolvedTitle)}`;
        return { title: resolvedTitle, extract, url: pageUrl, thumbnailUrl: str(obj(body.thumbnail).source) };
    }
}
