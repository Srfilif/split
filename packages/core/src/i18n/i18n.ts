/**
 * i18n mínimo y puro: catálogos tipados, resolución de locale y plantillas {param}.
 * Sin dependencias; el adaptador (bot/API) decide de dónde sale el locale.
 */
export const LOCALES = ['es', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'es';

export type Catalog = Readonly<Record<string, string>>;
export type Catalogs = Readonly<Record<Locale, Catalog>>;

/** Mapea un locale de Discord (`en-US`, `es-ES`, `pt-BR`…) a uno soportado. */
export function resolveLocale(discordLocale: string | null | undefined): Locale {
    const base = discordLocale?.toLowerCase().split(/[-_]/, 1)[0];
    return (LOCALES as readonly string[]).includes(base ?? '') ? (base as Locale) : DEFAULT_LOCALE;
}

export function interpolate(template: string, params: Readonly<Record<string, string | number>> = {}): string {
    return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in params ? String(params[key]) : match));
}

/**
 * Crea un traductor sobre unos catálogos. Si falta la clave en el locale, cae al
 * idioma por defecto y, en último caso, devuelve la propia clave (nunca lanza).
 */
export function createTranslator(catalogs: Catalogs) {
    return function t(locale: Locale, key: string, params?: Readonly<Record<string, string | number>>): string {
        const template = catalogs[locale][key] ?? catalogs[DEFAULT_LOCALE][key] ?? key;
        return interpolate(template, params);
    };
}

/** Claves presentes en el catálogo base pero ausentes en otro (para tests de paridad). */
export function missingKeys(base: Catalog, other: Catalog): string[] {
    return Object.keys(base).filter((key) => !(key in other));
}
