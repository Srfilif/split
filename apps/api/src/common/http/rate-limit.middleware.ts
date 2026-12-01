import type { NextFunction, Request, Response } from 'express';
import { ERROR_STATUS, errorResponse } from '@split/contracts';
import type { RedisKeyCommands } from '@split/core';

export interface RateLimitOptions {
    windowMs?: number;
    max?: number;
}

export function shouldRateLimit(path: string): boolean {
    return path === '/api/modules' || path.startsWith('/api/guilds') || path.startsWith('/api/public/forms');
}

function rateLimitKey(ip: string): string {
    return `rl:${ip}`;
}

let memberSeq = 0;

/**
 * Límite 180 req/min por IP con ventana deslizante en Redis (sorted set).
 * Sin Redis deja pasar (fail open): limitar no puede tumbar la API.
 */
export function createRedisRateLimitMiddleware(client: RedisKeyCommands, options: RateLimitOptions = {}) {
    const windowMs = options.windowMs ?? 60_000;
    const max = options.max ?? 180;
    const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));

    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        if (!shouldRateLimit(req.path)) {
            next();
            return;
        }
        try {
            const ip = req.ip ?? req.socket?.remoteAddress ?? 'unknown';
            const key = rateLimitKey(ip);
            const now = Date.now();
            memberSeq += 1;
            await client.zadd(key, now, `${now}:${memberSeq}`);
            await client.zremrangebyscore(key, 0, now - windowMs);
            const count = await client.zcard(key);
            await client.expire(key, windowSeconds);
            if (count > max) {
                res.status(ERROR_STATUS.RATE_LIMITED).json(
                    errorResponse('RATE_LIMITED', 'Demasiadas peticiones, espera un momento'),
                );
                return;
            }
            next();
        } catch {
            next();
        }
    };
}
