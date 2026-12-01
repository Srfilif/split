import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadApiEnv, toApiConfig } from '../src/api.js';
import { loadBotEnv, toDashboardConfig } from '../src/bot.js';

const BASE_BOT = {
    DISCORD_TOKEN: 'tok',
    CLIENT_ID: 'cid',
    DATABASE_URL: 'postgresql://u:p@h:5432/db',
};

describe('loadBotEnv', () => {
    test('env completo parsea con tipos normalizados', () => {
        const env = loadBotEnv({
            ...BASE_BOT,
            GUILD_ID: '123456789012345678',
            OWNER_IDS: '1, 2,1,, ',
            LOG_LEVEL: 'dbg',
            LOG_TO_FILE: 'false',
            LOG_DIR: 'logs-custom',
            LOG_RETENTION_DAYS: '7',
            NODE_ENV: 'production',
            ENABLE_DASHBOARD: 'true',
            DASHBOARD_PORT: '3001',
            DASHBOARD_URL: 'https://bot.ejemplo.com/',
            CLIENT_SECRET: 'sec',
            DASHBOARD_SECRET: 'sess',
        });
        assert.deepEqual(env.OWNER_IDS, ['1', '2']);
        assert.equal(env.LOG_LEVEL, 'debug');
        assert.equal(env.LOG_TO_FILE, false);
        assert.equal(env.LOG_RETENTION_DAYS, 7);
        assert.equal(env.ENABLE_DASHBOARD, true);
        assert.equal(env.DASHBOARD_PORT, 3001);
        const dash = toDashboardConfig(env);
        assert.equal(dash.baseUrl, 'https://bot.ejemplo.com');
        assert.equal(dash.enabled, true);
        assert.equal(dash.botToken, 'tok');
    });

    test('defaults: logs, dashboard apagado, puerto 3000', () => {
        const env = loadBotEnv({ ...BASE_BOT });
        assert.equal(env.LOG_LEVEL, 'info');
        assert.equal(env.LOG_TO_FILE, true);
        assert.equal(env.LOG_DIR, 'logs');
        assert.equal(env.LOG_RETENTION_DAYS, 14);
        assert.equal(env.NODE_ENV, 'development');
        assert.equal(env.ENABLE_DASHBOARD, false);
        assert.equal(env.DASHBOARD_PORT, 3000);
        assert.deepEqual(env.OWNER_IDS, []);
        assert.equal(env.GUILD_ID, undefined);
        assert.equal(toDashboardConfig(env).baseUrl, 'http://localhost:3000');
    });

    test('LOG_LEVEL tolera alias y basura (nunca falla)', () => {
        assert.equal(loadBotEnv({ ...BASE_BOT, LOG_LEVEL: 'DBG' }).LOG_LEVEL, 'debug');
        assert.equal(loadBotEnv({ ...BASE_BOT, LOG_LEVEL: 'warning' }).LOG_LEVEL, 'warn');
        assert.equal(loadBotEnv({ ...BASE_BOT, LOG_LEVEL: 'basura' }).LOG_LEVEL, 'info');
    });

    test('LOG_RETENTION_DAYS replica parseInt || 0', () => {
        assert.equal(loadBotEnv({ ...BASE_BOT, LOG_RETENTION_DAYS: 'abc' }).LOG_RETENTION_DAYS, 0);
        assert.equal(loadBotEnv({ ...BASE_BOT, LOG_RETENTION_DAYS: '0' }).LOG_RETENTION_DAYS, 0);
    });

    test('obligatorios: token, client y BD postgres', () => {
        assert.throws(() => loadBotEnv({ ...BASE_BOT, DISCORD_TOKEN: '' }), /DISCORD_TOKEN/);
        assert.throws(() => loadBotEnv({ CLIENT_ID: 'c', DATABASE_URL: BASE_BOT.DATABASE_URL }), /DISCORD_TOKEN/);
        assert.throws(() => loadBotEnv({ ...BASE_BOT, DATABASE_URL: 'sqlite://x' }), /DATABASE_URL/);
    });

    test('puerto con basura falla (fail fast, no 3000 silencioso)', () => {
        assert.throws(() => loadBotEnv({ ...BASE_BOT, DASHBOARD_PORT: 'abc' }), /DASHBOARD_PORT/);
        assert.throws(() => loadBotEnv({ ...BASE_BOT, DASHBOARD_PORT: '99999' }), /DASHBOARD_PORT/);
    });

    test('el mensaje nombra la clave sin filtrar valores', () => {
        try {
            loadBotEnv({ ...BASE_BOT, DATABASE_URL: 'sqlite://super-secreto-12345' });
            assert.fail('debió lanzar');
        } catch (error) {
            const message = (error as Error).message;
            assert.ok(message.startsWith('Invalid bot env:'));
            assert.ok(message.includes('DATABASE_URL'));
            assert.ok(!message.includes('super-secreto-12345'));
        }
    });
});

describe('loadApiEnv', () => {
    const BASE_API = {
        DATABASE_URL: 'postgresql://u:p@h:5432/db',
        DISCORD_CLIENT_ID: 'cid',
        DISCORD_CLIENT_SECRET: 'sec',
    };

    test('mínimo válido con defaults', () => {
        const env = loadApiEnv({ ...BASE_API });
        assert.equal(env.PORT, 3000);
        assert.equal(env.REDIS_URL, 'redis://localhost:6379');
        assert.deepEqual(env.CORS_ORIGINS, []);
        assert.equal(env.TRUST_PROXY, 'loopback');
        assert.equal(toApiConfig(env).baseUrl, 'http://localhost:3000');
    });

    test('producción exige secreto de sesión largo', () => {
        assert.throws(() => loadApiEnv({ ...BASE_API, NODE_ENV: 'production' }), /SESSION_SECRET/);
        assert.throws(
            () => loadApiEnv({ ...BASE_API, NODE_ENV: 'production', SESSION_SECRET: 'corto' }),
            /SESSION_SECRET/,
        );
        const env = loadApiEnv({
            ...BASE_API,
            NODE_ENV: 'production',
            SESSION_SECRET: 'x'.repeat(32),
            CORS_ORIGINS: 'https://dash.ejemplo.com',
        });
        assert.equal(env.NODE_ENV, 'production');
    });

    test('producción exige CORS explícito (nunca abierto con credenciales)', () => {
        assert.throws(
            () => loadApiEnv({ ...BASE_API, NODE_ENV: 'production', SESSION_SECRET: 'x'.repeat(32) }),
            /CORS_ORIGINS/,
        );
        const env = loadApiEnv({
            ...BASE_API,
            NODE_ENV: 'production',
            SESSION_SECRET: 'x'.repeat(32),
            CORS_ORIGINS: 'https://dash.ejemplo.com',
        });
        assert.deepEqual(env.CORS_ORIGINS, ['https://dash.ejemplo.com']);
    });

    test('TRUST_PROXY configurable para proxies inversos', () => {
        assert.equal(loadApiEnv({ ...BASE_API, TRUST_PROXY: 'uniquelocal' }).TRUST_PROXY, 'uniquelocal');
        assert.equal(loadApiEnv({ ...BASE_API, TRUST_PROXY: '' }).TRUST_PROXY, 'loopback');
    });

    test('URLs con esquema inválido fallan', () => {
        assert.throws(() => loadApiEnv({ ...BASE_API, REDIS_URL: 'http://x' }), /REDIS_URL/);
        assert.ok(loadApiEnv({ ...BASE_API, REDIS_URL: 'rediss://x:6380' }).REDIS_URL.startsWith('rediss://'));
    });

    test('CORS acepta lista separada por comas', () => {
        const env = loadApiEnv({ ...BASE_API, CORS_ORIGINS: 'https://a.com, https://b.com' });
        assert.deepEqual(env.CORS_ORIGINS, ['https://a.com', 'https://b.com']);
    });

    test('BOT_TOKEN opcional, FRONTEND_URL con default', () => {
        const env = loadApiEnv({ ...BASE_API });
        assert.equal(env.BOT_TOKEN, '');
        assert.equal(env.FRONTEND_URL, 'http://localhost:5173');
        const configured = toApiConfig(loadApiEnv({ ...BASE_API, FRONTEND_URL: 'https://dash.ejemplo.com/' }));
        assert.equal(configured.frontendUrl, 'https://dash.ejemplo.com');
        assert.equal(configured.callbackUrl, 'http://localhost:3000/auth/callback');
    });
});
