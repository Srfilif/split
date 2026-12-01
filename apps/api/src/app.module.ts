import { Module } from '@nestjs/common';
import type { DynamicModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import type { ApiConfig } from '@split/config';
import { API_CONFIG } from './api-config.js';
import { ApiErrorFilter } from './common/http/api-error.filter.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { RedisModule } from './redis/redis.module.js';
import { AuthModule } from './auth/auth.module.js';
import { PublicModule } from './public/public.module.js';
import { GuildsModule } from './guilds/guilds.module.js';
import { HealthController } from './health/health.controller.js';

@Module({})
export class AppModule {
    public static forRoot(config: ApiConfig): DynamicModule {
        return {
            module: AppModule,
            imports: [PrismaModule, RedisModule.forRoot(config), AuthModule, PublicModule, GuildsModule],
            controllers: [HealthController],
            providers: [
                { provide: API_CONFIG, useValue: config },
                { provide: APP_FILTER, useClass: ApiErrorFilter },
            ],
            exports: [API_CONFIG],
            global: true,
        };
    }
}
