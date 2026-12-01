/**
 * Mínima superficie Redis usada por los adaptadores (el cliente real es
 * ioredis; los tests usan dobles) y factoría de conexiones.
 */
import { Redis } from 'ioredis';

export interface RedisKeyCommands {
    get(key: string): Promise<string | null>;
    set(key: string, value: string): Promise<unknown>;
    setex(key: string, seconds: number, value: string): Promise<unknown>;
    del(...keys: string[]): Promise<number>;
    getdel(key: string): Promise<string | null>;
    expire(key: string, seconds: number): Promise<unknown>;
    zadd(key: string, score: number, member: string): Promise<unknown>;
    zremrangebyscore(key: string, min: number, max: number): Promise<unknown>;
    zcard(key: string): Promise<number>;
    quit(): Promise<unknown>;
    disconnect(): void;
}

/**
 * Conexión lista para caché y BullMQ. Falla rápido sin Redis
 * (enableOfflineQueue off) y reconecta sola en segundo plano.
 */
export function createRedisConnection(url: string): RedisKeyCommands {
    const client = new Redis(url, { maxRetriesPerRequest: null, enableOfflineQueue: false });
    client.on('error', () => {
        // Sin listener, ioredis relanza 'error' y tumba el proceso. Cada
        // comando también rechaza, que es donde se gestiona el fallo.
    });
    const minimal: RedisKeyCommands = client;
    return minimal;
}

/**
 * Cierre best-effort: intenta quit() y, si cuelga (sin conexión),
 * fuerza disconnect() tras el timeout. Nunca rechaza ni cuelga.
 */
export async function closeRedisConnection(client: RedisKeyCommands, timeoutMs = 1000): Promise<void> {
    const timeout = new Promise((resolve) => {
        const timer = setTimeout(resolve, timeoutMs);
        if (typeof timer.unref === 'function') timer.unref();
    });
    await Promise.race([
        client.quit().then(
            () => undefined,
            () => undefined,
        ),
        timeout,
    ]);
    client.disconnect();
}
