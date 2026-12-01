import { Inject, Module } from '@nestjs/common';
import type { DynamicModule, OnApplicationShutdown } from '@nestjs/common';
import type { ApiConfig } from '@split/config';
import { RedisCache, closeRedisConnection, createRedisConnection } from '@split/core';
import type { RedisKeyCommands } from '@split/core';

export const REDIS = Symbol('REDIS');
export const CACHE = Symbol('CACHE');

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
                { provide: REDIS, useFactory: () => createRedisConnection(config.REDIS_URL) },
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
