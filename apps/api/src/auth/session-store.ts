import { Inject, Injectable } from '@nestjs/common';
import type { ICache } from '@split/core';
import { CACHE } from '../redis/redis.module.js';
import type { DiscordSessionUser, SessionData } from './session.types.js';
import { SESSION_TTL_MS, newSid } from './session-cookie.js';

export const SESSION_STORE = Symbol('SESSION_STORE');

export interface CreateSessionInput {
    accessToken: string;
    refreshToken: string | null;
    expiresIn: number;
    user: DiscordSessionUser;
}

export interface SessionStore {
    create(input: CreateSessionInput): Promise<string>;
    get(sid: string): Promise<SessionData | null>;
    touch(sid: string, session: SessionData): Promise<void>;
    destroy(sid: string): Promise<void>;
}

const SESSION_TTL_SECONDS = Math.floor(SESSION_TTL_MS / 1000);

function sessionKey(sid: string): string {
    return `session:${sid}`;
}

/**
 * Sesiones en Redis con TTL deslizante (cada touch renueva 7 días).
 * Mejora sobre legacy, cuyo TTL era absoluto desde la creación.
 */
@Injectable()
export class RedisSessionStore implements SessionStore {
    private readonly cache: ICache;

    public constructor(@Inject(CACHE) cache: ICache) {
        this.cache = cache;
    }

    public async create(input: CreateSessionInput): Promise<string> {
        const sid = newSid();
        const session: SessionData = {
            accessToken: input.accessToken,
            refreshToken: input.refreshToken,
            expiresAt: Date.now() + (input.expiresIn ?? 604800) * 1000,
            user: input.user,
            createdAt: Date.now(),
            guildsCache: null,
            guildsFetchedAt: 0,
        };
        await this.cache.set(sessionKey(sid), JSON.stringify(session), SESSION_TTL_SECONDS);
        return sid;
    }

    public async get(sid: string): Promise<SessionData | null> {
        const raw = await this.cache.get(sessionKey(sid));
        if (!raw) return null;
        try {
            return JSON.parse(raw) as SessionData;
        } catch {
            await this.cache.del(sessionKey(sid));
            return null;
        }
    }

    public async touch(sid: string, session: SessionData): Promise<void> {
        await this.cache.set(sessionKey(sid), JSON.stringify(session), SESSION_TTL_SECONDS);
    }

    public async destroy(sid: string): Promise<void> {
        await this.cache.del(sessionKey(sid));
    }
}
