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
} from '../domain/ports.js';
import { isValidConvertAmount, normalizeCurrency, roundMoney } from '../domain/rules.js';

export type UtilityError = 'INVALID_INPUT' | 'NOT_FOUND' | 'UNAVAILABLE';
export type UtilityResult<T> = { ok: true; value: T } | { ok: false; error: UtilityError };

/** Ejecuta la llamada a un proveedor y traduce fallos de red a UNAVAILABLE. */
async function guard<T>(call: () => Promise<T | null>): Promise<UtilityResult<T>> {
    try {
        const value = await call();
        return value === null ? { ok: false, error: 'NOT_FOUND' } : { ok: true, value };
    } catch {
        return { ok: false, error: 'UNAVAILABLE' };
    }
}

export class GetWeatherUseCase {
    private readonly provider: WeatherProvider;

    public constructor(provider: WeatherProvider) {
        this.provider = provider;
    }

    public async execute(input: {
        city: string;
        language: string;
    }): Promise<UtilityResult<{ place: Place; weather: CurrentWeather }>> {
        const city = input.city.trim();
        if (city.length < 2 || city.length > 80) return { ok: false, error: 'INVALID_INPUT' };
        return guard(async () => {
            const place = await this.provider.searchPlace(city, input.language);
            if (!place) return null;
            return { place, weather: await this.provider.current(place) };
        });
    }
}

export interface ConversionResult {
    from: string;
    to: string;
    amount: number;
    rate: number;
    result: number;
}

export class ConvertCurrencyUseCase {
    private readonly provider: ExchangeRateProvider;

    public constructor(provider: ExchangeRateProvider) {
        this.provider = provider;
    }

    public async execute(input: {
        amount: number;
        from: string;
        to: string;
    }): Promise<UtilityResult<ConversionResult>> {
        const from = normalizeCurrency(input.from);
        const to = normalizeCurrency(input.to);
        if (!from || !to || !isValidConvertAmount(input.amount)) return { ok: false, error: 'INVALID_INPUT' };
        return guard(async () => {
            const rates = await this.provider.ratesFor(from);
            const rate = rates?.[to];
            if (rate === undefined) return null;
            return { from, to, amount: input.amount, rate, result: roundMoney(input.amount * rate) };
        });
    }
}

export class GetCryptoPriceUseCase {
    private readonly provider: CryptoPriceProvider;

    public constructor(provider: CryptoPriceProvider) {
        this.provider = provider;
    }

    public async execute(input: {
        coin: string;
        currency: string;
    }): Promise<UtilityResult<CryptoQuote & { coin: string; currency: string }>> {
        const coin = input.coin.trim().toLowerCase();
        const currency = input.currency.trim().toLowerCase();
        if (!/^[a-z0-9-]{1,60}$/.test(coin) || !/^[a-z]{3,5}$/.test(currency))
            return { ok: false, error: 'INVALID_INPUT' };
        return guard(async () => {
            const quote = await this.provider.quote(coin, currency);
            return quote ? { ...quote, coin, currency: currency.toUpperCase() } : null;
        });
    }
}

export class DefineWordUseCase {
    private readonly provider: DictionaryProvider;

    public constructor(provider: DictionaryProvider) {
        this.provider = provider;
    }

    public async execute(input: { word: string; language: string }): Promise<UtilityResult<WordDefinition>> {
        const word = input.word.trim().toLowerCase();
        if (!word || word.length > 40 || /\s/.test(word)) return { ok: false, error: 'INVALID_INPUT' };
        return guard(() => this.provider.define(word, input.language));
    }
}

export class GetWikiSummaryUseCase {
    private readonly provider: WikiProvider;

    public constructor(provider: WikiProvider) {
        this.provider = provider;
    }

    public async execute(input: { query: string; language: string }): Promise<UtilityResult<WikiSummary>> {
        const query = input.query.trim();
        if (query.length < 2 || query.length > 100) return { ok: false, error: 'INVALID_INPUT' };
        return guard(() => this.provider.summary(query, input.language));
    }
}
