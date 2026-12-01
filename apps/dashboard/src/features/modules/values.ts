/** Transformaciones puras entre widgets y valores del contrato. */

/** string-list ↔ textarea (una por línea, sin vacías ni duplicados de borde). */
export function stringListToText(value: unknown): string {
    if (!Array.isArray(value)) return '';
    return value.filter((item): item is string => typeof item === 'string').join('\n');
}

export function textToStringList(text: string): string[] {
    return text
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
}

/** Número requerido: vacío → undefined (se omite en el PUT parcial). */
export function textToNumber(text: string): number | undefined {
    if (text.trim() === '') return undefined;
    const parsed = Number(text);
    return Number.isFinite(parsed) ? parsed : undefined;
}

/** Número anulable (stock): vacío → null (ilimitado). */
export function textToNullableNumber(text: string): number | null {
    if (text.trim() === '') return null;
    const parsed = Number(text);
    return Number.isFinite(parsed) ? parsed : null;
}
