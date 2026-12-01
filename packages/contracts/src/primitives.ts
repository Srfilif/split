/**
 * Primitivas de validación con paridad con los validadores legacy
 * (apps/bot/src/dashboard/modules.js: vBool, vInt, vStr, vId, ...).
 *
 * Diferencias intencionales (más estrictas, documentadas):
 * - vInt(null) y vInt('') daban 0 en legacy (Number(null) === 0);
 *   aquí se rechazan: un número ausente se omite, no se envía nulo.
 */

import { z } from 'zod';

export const SNOWFLAKE_RE = /^\d{5,25}$/;
export const COLOR_RE = /^#([0-9A-F]{3}){1,2}$/i;
export const HTTP_URL_RE = /^https?:\/\/.+/i;

export const snowflakeSchema = z.string().regex(SNOWFLAKE_RE);

/** vBool: boolean o 'true'/'false'. */
export const lenientBoolean = z.preprocess((value: unknown) => {
    if (typeof value === 'boolean') return value;
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
}, z.boolean());

/** vInt: número o string numérico, entero, con rango opcional. */
export function lenientInt(options: { min?: number; max?: number } = {}) {
    let inner = z.number().int();
    if (options.min !== undefined) inner = inner.min(options.min);
    if (options.max !== undefined) inner = inner.max(options.max);
    return z.preprocess((value: unknown) => {
        if (typeof value === 'number') return value;
        if (typeof value === 'string' && value.trim() !== '') {
            const parsed = Number(value);
            return Number.isNaN(parsed) ? value : parsed;
        }
        return value;
    }, inner);
}

/** vStr requerido: texto no vacío (recortado) con longitud máxima. */
export function requiredText(options: { max?: number } = {}) {
    const inner = options.max === undefined ? z.string().min(1) : z.string().min(1).max(options.max);
    return z.preprocess((value: unknown) => (typeof value === 'string' ? value.trim() : value), inner);
}

/** vOptStr: texto recortado o vacío → null. */
export function optionalText(options: { max?: number } = {}) {
    const inner = options.max === undefined ? z.string() : z.string().max(options.max);
    return z.preprocess((value: unknown) => {
        if (value === null || value === undefined) return null;
        if (typeof value !== 'string') return value;
        const trimmed = value.trim();
        return trimmed === '' ? null : trimmed;
    }, inner.nullable());
}

/** vId: snowflake o vacío → null. */
export const nullableSnowflake = z.preprocess((value: unknown) => {
    if (value === null || value === undefined || value === '') return null;
    return value;
}, snowflakeSchema.nullable());

/** vIdList: array o texto separado por comas/espacios; filtra vacíos, dedup. */
export const snowflakeList = z.preprocess((value: unknown) => {
    if (value === null || value === undefined) return [];
    const items = Array.isArray(value) ? value : String(value).split(/[,\s]+/);
    const out: string[] = [];
    for (const item of items) {
        const id = String(item).trim();
        if (id === '' || out.includes(id)) continue;
        out.push(id);
    }
    return out;
}, z.array(snowflakeSchema));

/** vStrList: array o texto separado por saltos/comas; filtra vacíos, dedup. */
export function textList(options: { maxItem?: number; maxItems?: number } = {}) {
    const maxItem = options.maxItem ?? 100;
    const maxItems = options.maxItems ?? 200;
    return z.preprocess(
        (value: unknown) => {
            if (value === null || value === undefined) return [];
            const items = Array.isArray(value) ? value : String(value).split(/[\n,]+/);
            const out: string[] = [];
            for (const item of items) {
                const text = String(item).trim();
                if (text === '' || out.includes(text)) continue;
                out.push(text);
            }
            return out;
        },
        z.array(z.string().max(maxItem)).max(maxItems),
    );
}

/** vColor: hexadecimal #RGB/#RRGGBB o vacío → fallback. */
export function hexColor(fallback = '#5865F2') {
    return z.preprocess((value: unknown) => {
        if (value === null || value === undefined || value === '') return fallback;
        return typeof value === 'string' ? value.trim() : value;
    }, z.string().regex(COLOR_RE));
}

/** vUrl: URL http(s) recortada a 500 caracteres o vacío → null. */
export const nullableHttpUrl = z.preprocess((value: unknown) => {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value !== 'string') return value;
    return value.trim().slice(0, 500);
}, z.string().regex(HTTP_URL_RE).nullable());

/** parseJsonArray: JSON tolerante (basura → []). Lo no-string se filtra. */
export const lenientJsonStringArray = z.preprocess((value: unknown) => {
    if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
    if (typeof value !== 'string') return [];
    try {
        const parsed: unknown = JSON.parse(value);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter((item): item is string => typeof item === 'string');
    } catch {
        return [];
    }
}, z.array(z.string()));
