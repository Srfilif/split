import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { NextFunction, Request, Response } from 'express';
import type { RedisKeyCommands } from '@split/core';
import { createRedisRateLimitMiddleware, shouldRateLimit } from '../src/common/http/rate-limit.middleware.js';

class FakeSortedSet {
    public readonly sets = new Map<string, Array<{ score: number; member: string }>>();
    public readonly expirations = new Map<string, number>();
    public fail = false;

    private guard(): void {
        if (this.fail) throw new Error('redis caído');
    }

    public async zadd(key: string, score: number, member: string): Promise<number> {
        this.guard();
        const list = this.sets.get(key) ?? [];
        list.push({ score, member });
        this.sets.set(key, list);
        return 1;
    }

    public async zremrangebyscore(key: string, min: number, max: number): Promise<number> {
        this.guard();
        const list = this.sets.get(key) ?? [];
        const kept = list.filter((entry) => entry.score < min || entry.score > max);
        this.sets.set(key, kept);
        return list.length - kept.length;
    }

    public async zcard(key: string): Promise<number> {
        this.guard();
        return (this.sets.get(key) ?? []).length;
    }

    public async expire(key: string, seconds: number): Promise<number> {
        this.guard();
        this.expirations.set(key, seconds);
        return 1;
    }
}

function asRedis(fake: FakeSortedSet): RedisKeyCommands {
    return fake as unknown as RedisKeyCommands;
}

function fakeReq(path: string, ip = '1.2.3.4'): Request {
    return { path, ip } as Request;
}

function fakeRes(): { res: Response; state: { statusCode: number; body: unknown } } {
    const state = { statusCode: 0, body: null as unknown };
    const res = {
        status: (code: number) => {
            state.statusCode = code;
            return res;
        },
        json: (payload: unknown) => {
            state.body = payload;
            return res;
        },
    } as unknown as Response;
    return { res, state };
}

describe('rate-limit Redis', () => {
    test('solo limita /api/modules y /api/guilds*', () => {
        assert.equal(shouldRateLimit('/api/modules'), true);
        assert.equal(shouldRateLimit('/api/guilds'), true);
        assert.equal(shouldRateLimit('/api/guilds/123/moderation'), true);
        assert.equal(shouldRateLimit('/api/public/stats'), false);
        assert.equal(shouldRateLimit('/auth/me'), false);
    });

    test('pasa hasta el tope y luego responde 429 con sobre de error', async () => {
        const middleware = createRedisRateLimitMiddleware(asRedis(new FakeSortedSet()), { max: 2 });
        let nextCalls = 0;
        const next = (async () => { nextCalls += 1; }) as unknown as NextFunction;

        await middleware(fakeReq('/api/guilds'), fakeRes().res, next);
        await middleware(fakeReq('/api/guilds'), fakeRes().res, next);
        assert.equal(nextCalls, 2);

        const limited = fakeRes();
        await middleware(fakeReq('/api/guilds'), limited.res, next);
        assert.equal(nextCalls, 2);
        assert.equal(limited.state.statusCode, 429);
        assert.equal((limited.state.body as { code: string }).code, 'RATE_LIMITED');
    });

    test('la ventana deslizante olvida marcas antiguas', async () => {
        const fake = new FakeSortedSet();
        await fake.zadd('rl:9.9.9.9', Date.now() - 120_000, 'vieja');
        const middleware = createRedisRateLimitMiddleware(asRedis(fake), { max: 2 });
        let nextCalls = 0;
        const next = (async () => { nextCalls += 1; }) as unknown as NextFunction;
        await middleware(fakeReq('/api/guilds', '9.9.9.9'), fakeRes().res, next);
        assert.equal(nextCalls, 1);
        assert.equal(fake.sets.get('rl:9.9.9.9')?.length, 1);
    });

    test('las IPs no se mezclan y sin Redis deja pasar (fail open)', async () => {
        const fake = new FakeSortedSet();
        const middleware = createRedisRateLimitMiddleware(asRedis(fake), { max: 1 });
        let nextCalls = 0;
        const next = (async () => { nextCalls += 1; }) as unknown as NextFunction;

        await middleware(fakeReq('/api/guilds', '1.1.1.1'), fakeRes().res, next);
        await middleware(fakeReq('/api/guilds', '2.2.2.2'), fakeRes().res, next);
        assert.equal(nextCalls, 2);

        fake.fail = true;
        await middleware(fakeReq('/api/guilds', '1.1.1.1'), fakeRes().res, next);
        assert.equal(nextCalls, 3);
    });
});
