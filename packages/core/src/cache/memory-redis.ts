import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { RedisKeyCommands } from './redis.js';

/** Archivo que comparten el bot y la API en desarrollo para intercambiar estadísticas sin Redis. */
export function devCacheFile(): string {
    return path.join(os.tmpdir(), 'split-dev-cache.json');
}

export interface MemoryRedisOptions {
    /** Si se indica, las claves de texto se guardan en este archivo para compartirlas entre procesos. */
    file?: string;
}

type Entry = { value: string; expiresAt: number | null };

/**
 * Sustituto de Redis para desarrollo local sin Docker.
 * shortcut: sin `file` es un solo proceso en memoria; con `file` varios procesos comparten las claves de texto
 * (sin bloqueo: una carrera puede perder una escritura). Los conjuntos ordenados (rate limit) siguen en memoria.
 * En producción se usa Redis real.
 */
export class MemoryRedis implements RedisKeyCommands {
    private values = new Map<string, Entry>();
    private readonly zsets = new Map<string, Map<string, number>>();
    private readonly file: string | undefined;

    public constructor(options: MemoryRedisOptions = {}) {
        this.file = options.file;
    }

    /** Relee el archivo compartido antes de cada lectura. */
    private load(): void {
        if (!this.file) return;
        try {
            const parsed = JSON.parse(fs.readFileSync(this.file, 'utf8')) as Record<string, Entry>;
            this.values = new Map(Object.entries(parsed));
        } catch {
            // Sin archivo todavía o a medio escribir: se conserva lo que haya en memoria.
        }
    }

    /** Guarda el archivo compartido (escritura atómica con renombrado). */
    private save(): void {
        if (!this.file) return;
        try {
            const temp = `${this.file}.${process.pid}.tmp`;
            fs.writeFileSync(temp, JSON.stringify(Object.fromEntries(this.values)));
            fs.renameSync(temp, this.file);
        } catch {
            // El caché de desarrollo nunca debe romper el proceso.
        }
    }

    private live(key: string): string | null {
        this.load();
        const entry = this.values.get(key);
        if (!entry) return null;
        if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
            this.values.delete(key);
            return null;
        }
        return entry.value;
    }

    public async get(key: string): Promise<string | null> {
        return this.live(key);
    }

    public async set(key: string, value: string): Promise<unknown> {
        this.load();
        this.values.set(key, { value, expiresAt: null });
        this.save();
        return 'OK';
    }

    public async setex(key: string, seconds: number, value: string): Promise<unknown> {
        this.load();
        this.values.set(key, { value, expiresAt: Date.now() + seconds * 1000 });
        this.save();
        return 'OK';
    }

    public async del(...keys: string[]): Promise<number> {
        this.load();
        let removed = 0;
        for (const key of keys) {
            if (this.values.delete(key)) removed += 1;
            if (this.zsets.delete(key)) removed += 1;
        }
        this.save();
        return removed;
    }

    public async getdel(key: string): Promise<string | null> {
        const value = this.live(key);
        this.values.delete(key);
        this.save();
        return value;
    }

    public async expire(key: string, seconds: number): Promise<unknown> {
        this.load();
        const entry = this.values.get(key);
        if (entry) entry.expiresAt = Date.now() + seconds * 1000;
        this.save();
        return entry ? 1 : 0;
    }

    public async zadd(key: string, score: number, member: string): Promise<unknown> {
        const set = this.zsets.get(key) ?? new Map<string, number>();
        set.set(member, score);
        this.zsets.set(key, set);
        return 1;
    }

    public async zremrangebyscore(key: string, min: number, max: number): Promise<unknown> {
        const set = this.zsets.get(key);
        if (!set) return 0;
        let removed = 0;
        for (const [member, score] of set) {
            if (score >= min && score <= max) {
                set.delete(member);
                removed += 1;
            }
        }
        return removed;
    }

    public async zcard(key: string): Promise<number> {
        return this.zsets.get(key)?.size ?? 0;
    }

    public async quit(): Promise<unknown> {
        return 'OK';
    }

    public disconnect(): void {}
}
