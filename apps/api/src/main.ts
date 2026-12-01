import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { loadApiEnv, toApiConfig } from '@split/config';
import type { RedisKeyCommands } from '@split/core';
import { AppModule } from './app.module.js';
import { createRedisRateLimitMiddleware } from './common/http/rate-limit.middleware.js';
import { createRequestLogger } from './common/http/request-logger.middleware.js';
import { requestId } from './common/http/request-id.middleware.js';
import { securityHeaders } from './common/http/security-headers.middleware.js';
import { REDIS } from './redis/redis.module.js';

async function bootstrap(): Promise<void> {
    const env = loadApiEnv();
    if (!env.SESSION_SECRET) {
        env.SESSION_SECRET = randomBytes(32).toString('hex');
        Logger.warn('SESSION_SECRET vacío: se usa uno efímero (las sesiones no sobreviven reinicios)', 'Bootstrap');
    }
    const config = toApiConfig(env);
    const app = await NestFactory.create(AppModule.forRoot(config));
    app.getHttpAdapter().getInstance().set('trust proxy', config.TRUST_PROXY);
    app.use(requestId);
    app.use(securityHeaders);
    app.use(createRequestLogger((message) => Logger.log(message, 'HTTP')));
    app.use(cookieParser());
    app.use(createRedisRateLimitMiddleware(app.get<RedisKeyCommands>(REDIS)));
    if (config.CORS_ORIGINS.length === 0) {
        Logger.warn('CORS abierto (refleja cualquier origen con credenciales): solo para desarrollo', 'Bootstrap');
    }
    app.enableCors({
        origin: config.CORS_ORIGINS.length > 0 ? config.CORS_ORIGINS : true,
        credentials: true,
    });
    app.enableShutdownHooks();
    await app.listen(config.PORT);
    Logger.log(`API en ${config.baseUrl}`, 'Bootstrap');
}

void bootstrap();
