/** Reglas puras de las utilidades (sin red). */

const CURRENCY_CODE = /^[A-Za-z]{3}$/;
export const MAX_CONVERT_AMOUNT = 1_000_000_000_000;

export function normalizeCurrency(code: string): string | null {
    const trimmed = code.trim();
    return CURRENCY_CODE.test(trimmed) ? trimmed.toUpperCase() : null;
}

export function isValidConvertAmount(amount: number): boolean {
    return Number.isFinite(amount) && amount > 0 && amount <= MAX_CONVERT_AMOUNT;
}

/** Redondea a 2 decimales (o a 6 si el valor es muy pequeño, como en cripto). */
export function roundMoney(value: number): number {
    const decimals = Math.abs(value) < 0.01 ? 6 : 2;
    const factor = 10 ** decimals;
    return Math.round(value * factor) / factor;
}

export function celsiusToFahrenheit(celsius: number): number {
    return Math.round((celsius * 9) / 5 + 32);
}

/** Códigos WMO de Open-Meteo → texto y emoji. */
const WEATHER: Array<{ codes: number[]; es: string; en: string; emoji: string }> = [
    { codes: [0], es: 'Despejado', en: 'Clear sky', emoji: '☀️' },
    { codes: [1, 2], es: 'Parcialmente nublado', en: 'Partly cloudy', emoji: '⛅' },
    { codes: [3], es: 'Nublado', en: 'Overcast', emoji: '☁️' },
    { codes: [45, 48], es: 'Niebla', en: 'Fog', emoji: '🌫️' },
    { codes: [51, 53, 55, 56, 57], es: 'Llovizna', en: 'Drizzle', emoji: '🌦️' },
    { codes: [61, 63, 65, 66, 67, 80, 81, 82], es: 'Lluvia', en: 'Rain', emoji: '🌧️' },
    { codes: [71, 73, 75, 77, 85, 86], es: 'Nieve', en: 'Snow', emoji: '❄️' },
    { codes: [95, 96, 99], es: 'Tormenta', en: 'Thunderstorm', emoji: '⛈️' },
];

export function describeWeather(code: number, locale: 'es' | 'en'): { text: string; emoji: string } {
    const entry = WEATHER.find((item) => item.codes.includes(code));
    return entry
        ? { text: entry[locale], emoji: entry.emoji }
        : { text: locale === 'es' ? 'Desconocido' : 'Unknown', emoji: '🌡️' };
}

/** Recorta un texto largo sin cortar a mitad de palabra. */
export function truncateUtilityText(text: string, max: number): string {
    if (text.length <= max) return text;
    const cut = text.slice(0, max - 1);
    const lastSpace = cut.lastIndexOf(' ');
    return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}
