/** Quita claves undefined (PUT parcial: ausente no es lo mismo que nulo). */
export function stripUndefined<T extends Record<string, unknown>>(input: T): Partial<T> {
    const out: Partial<T> = {};
    for (const [key, value] of Object.entries(input)) {
        if (value !== undefined) (out as Record<string, unknown>)[key] = value;
    }
    return out;
}
