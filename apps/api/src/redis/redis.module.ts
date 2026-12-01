import { Inject, Module } from '@nestjs/common';
import type { DynamicModule, OnApplicationShutdown } from '@nestjs/common';
import type { ApiConfig } from '@split/config';
import { MemoryRedis, RedisCache, closeRedisConnection, createRedisConnection, devCacheFile } from '@split/core';
import type { RedisKeyCommands } from '@split/core';

export const REDIS = Symbol('REDIS');
export const CACHE = Symbol('CACHE');

/** Desarrollo sin REDIS_URL: Redis en memoria, no hace falta Docker. */
function devWithoutRedis(): boolean {
    return !process.env.REDIS_URL && process.env.NODE_ENV !== 'production';
}

@Module({})
export class RedisModule implements OnApplicationShutdown {
    private readonly redis: RedisKeyCommands;

    public constructor(@Inject(REDIS) redis: RedisKeyCommands) {
        this.redis = redis;
    }

    public async onApplicationShutdown(): Promise<void> {
        await closeRedisConnection(this.redis);
    }

    public static forRoot(config: ApiConfig): DynamicModule {
        return {
            module: RedisModule,
            global: true,
            providers: [
                {
                    provide: REDIS,
                    useFactory: () =>
                        devWithoutRedis()
                            ? new MemoryRedis({ file: devCacheFile() })
                            : createRedisConnection(config.REDIS_URL),
                },
                {
                    provide: CACHE,
                    useFactory: (redis: RedisKeyCommands) => new RedisCache(redis),
                    inject: [REDIS],
                },
            ],
            exports: [REDIS, CACHE],
        };
    }
}
