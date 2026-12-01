/**
 * Puerto de caché clave-valor con TTL.
 */
export interface ICache {
    get(key: string): Promise<string | null>;
    set(key: string, value: string, ttlSeconds?: number): Promise<void>;
    del(key: string): Promise<void>;
    /** Lectura destructiva atómica (tokens de un solo uso). */
    take(key: string): Promise<string | null>;
}

interface Entry {
    value: string;
    expiresAt: number | null;
}

export class MemoryCache implements ICache {
    private readonly entries = new Map<string, Entry>();

    public constructor() {
        const timer = setInterval(() => this.sweep(), 60_000);
        if (typeof timer.unref === 'function') timer.unref();
    }

    public async get(key: string): Promise<string | null> {
        const entry = this.entries.get(key);
        if (!entry) return null;
        if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
            this.entries.delete(key);
            return null;
        }
        return entry.value;
    }

    public async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
        this.entries.set(key, {
            value,
            expiresAt: ttlSeconds === undefined ? null : Date.now() + ttlSeconds * 1000,
        });
    }

    public async del(key: string): Promise<void> {
        this.entries.delete(key);
    }

    public async take(key: string): Promise<string | null> {
        const value = await this.get(key);
        if (value !== null) this.entries.delete(key);
        return value;
    }

    private sweep(): void {
        const now = Date.now();
        for (const [key, entry] of this.entries) {
            if (entry.expiresAt !== null && entry.expiresAt <= now) this.entries.delete(key);
        }
    }
}
