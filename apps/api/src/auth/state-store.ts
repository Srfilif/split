import { randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { ICache } from '@split/core';
import { CACHE } from '../redis/redis.module.js';

export const STATE_STORE = Symbol('STATE_STORE');
const STATE_TTL_SECONDS = 10 * 60; // 10 minutos

export interface ConsumedState {
    redirect: string;
}

export interface StateStore {
    create(redirect: string): Promise<string>;
    consume(state: string): Promise<ConsumedState | null>;
}

@Injectable()
export class RedisStateStore implements StateStore {
    private readonly cache: ICache;

    public constructor(@Inject(CACHE) cache: ICache) {
        this.cache = cache;
    }

    public async create(redirect: string): Promise<string> {
        const state = randomBytes(16).toString('hex');
        await this.cache.set(`state:${state}`, JSON.stringify({ redirect }), STATE_TTL_SECONDS);
        return state;
    }

    public async consume(state: string): Promise<ConsumedState | null> {
        const raw = await this.cache.take(`state:${state}`);
        if (!raw) return null;
        try {
            const parsed = JSON.parse(raw) as { redirect?: unknown };
            return typeof parsed.redirect === 'string' ? { redirect: parsed.redirect } : null;
        } catch {
            return null;
        }
    }
}
