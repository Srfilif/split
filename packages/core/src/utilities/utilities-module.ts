/**
 * Raíz de composición del contexto de utilidades (APIs públicas sin clave).
 */
import {
    ConvertCurrencyUseCase,
    DefineWordUseCase,
    GetCryptoPriceUseCase,
    GetWeatherUseCase,
    GetWikiSummaryUseCase,
} from './application/utility-use-cases.js';
import {
    CoinGeckoPriceProvider,
    DictionaryApiProvider,
    ErApiExchangeRateProvider,
    OpenMeteoWeatherProvider,
    WikipediaProvider,
} from './infrastructure/http/http-providers.js';
import type { FetchLike } from './infrastructure/http/http-providers.js';

export function createUtilitiesModule(deps: { fetch: FetchLike }) {
    return {
        weather: new GetWeatherUseCase(new OpenMeteoWeatherProvider(deps.fetch)),
        convertCurrency: new ConvertCurrencyUseCase(new ErApiExchangeRateProvider(deps.fetch)),
        cryptoPrice: new GetCryptoPriceUseCase(new CoinGeckoPriceProvider(deps.fetch)),
        define: new DefineWordUseCase(new DictionaryApiProvider(deps.fetch)),
        wiki: new GetWikiSummaryUseCase(new WikipediaProvider(deps.fetch)),
    };
}

export type UtilitiesModule = ReturnType<typeof createUtilitiesModule>;
