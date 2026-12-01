/**
 * Prisma `upsert` no es atómico en todos los casos: dos llamadas concurrentes que crean la misma
 * fila pueden hacer que una falle con P2002 (violación de unicidad). Al reintentar, la fila ya
 * existe y el upsert la actualiza/lee sin error.
 */
const UNIQUE_VIOLATION = 'P2002';

function isUniqueViolation(error: unknown): boolean {
    return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === UNIQUE_VIOLATION;
}

export async function retryOnUniqueViolation<T>(operation: () => Promise<T>, attempts = 2): Promise<T> {
    for (let attempt = 1; ; attempt++) {
        try {
            return await operation();
        } catch (error) {
            if (attempt >= attempts || !isUniqueViolation(error)) throw error;
        }
    }
}
