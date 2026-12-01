import en from '../messages/en.json';
import es from '../messages/es.json';

export const locales = ['es', 'en'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'es';

/** La estructura la define es.json; en.json debe cumplirla (si falta una clave, no compila). */
export type Dictionary = typeof es;

const dictionaries: Record<Locale, Dictionary> = { es, en };

export function isLocale(value: string): value is Locale {
    return (locales as readonly string[]).includes(value);
}

export function getDictionary(locale: Locale): Dictionary {
    return dictionaries[locale];
}

/** Ruta con prefijo de idioma y barra final (el sitio se exporta con trailingSlash). */
export function localePath(locale: Locale, path = ''): string {
    const clean = path.replace(/^\/+|\/+$/g, '');
    return clean === '' ? `/${locale}/` : `/${locale}/${clean}/`;
}

/** Misma ruta en otro idioma: cambia solo el primer segmento. */
export function switchLocalePath(pathname: string, target: Locale): string {
    const segments = pathname.split('/').filter(Boolean);
    if (segments.length > 0 && isLocale(segments[0] as string)) segments.shift();
    return localePath(target, segments.join('/'));
}

/** Rellena `{count}` y similares en un texto del diccionario. */
export function format(template: string, values: Record<string, string | number>): string {
    return template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? `{${key}}`));
}
