/**
 * Puertos del contexto de utilidades: cada API pública externa se esconde tras una interfaz.
 * Un proveedor devuelve `null` cuando no hay resultado y lanza ante fallos de red.
 */
export interface Place {
    name: string;
    country: string | null;
    latitude: number;
    longitude: number;
}

export interface CurrentWeather {
    temperatureC: number;
    feelsLikeC: number;
    humidityPercent: number;
    windKmh: number;
    weatherCode: number;
}

export interface WeatherProvider {
    searchPlace(query: string, language: string): Promise<Place | null>;
    current(place: Place): Promise<CurrentWeather>;
}

export interface ExchangeRateProvider {
    /** Tasas respecto a `base` (p. ej. { COP: 4000 }), o null si la divisa no existe. */
    ratesFor(base: string): Promise<Record<string, number> | null>;
}

export interface CryptoQuote {
    price: number;
    change24hPercent: number | null;
}

export interface CryptoPriceProvider {
    quote(coinId: string, vsCurrency: string): Promise<CryptoQuote | null>;
}

export interface WordDefinition {
    word: string;
    phonetic: string | null;
    meanings: Array<{ partOfSpeech: string; definitions: string[] }>;
}

export interface DictionaryProvider {
    define(word: string, language: string): Promise<WordDefinition | null>;
}

export interface WikiSummary {
    title: string;
    extract: string;
    url: string;
    thumbnailUrl: string | null;
}

export interface WikiProvider {
    summary(title: string, language: string): Promise<WikiSummary | null>;
}
