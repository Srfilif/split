import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import inject from 'light-my-request';
import { ModerationConfig, asGuildId } from '@split/core';
import type { GuildId, ModerationConfigRepository } from '@split/core';
import { loadApiEnv, toApiConfig } from '@split/config';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { DISCORD_OAUTH } from '../src/auth/discord-oauth.js';
import type { DiscordOAuth, OAuthTokens } from '../src/auth/discord-oauth.js';
import { BOT_PRESENCE } from '../src/auth/bot-presence.js';
import type { BotPresence } from '../src/auth/bot-presence.js';
import { MemoryCache } from '@split/core';
import { CACHE, REDIS } from '../src/redis/redis.module.js';
import type { DiscordGuildRef, DiscordSessionUser } from '../src/auth/session.types.js';

export type Dispatch = Parameters<typeof inject>[0];

/** Cliente HTTP en proceso con jar de cookies. */
export class Jar {
    private readonly cookies = new Map<string, string>();

    public constructor(private readonly dispatch: Dispatch) {}

    public async request(options: { method?: string; url: string; payload?: unknown }) {
        const headers: Record<string, string> = {};
        if (this.cookies.size > 0) {
            headers.cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
        }
        const hasPayload = options.payload !== undefined;
        if (hasPayload) headers['content-type'] = 'application/json';
        const res = await inject(this.dispatch, {
            method: options.method ?? 'GET',
            url: options.url,
            headers,
            payload: hasPayload ? JSON.stringify(options.payload) : undefined,
        });
        for (const cookie of res.cookies) {
            if (cookie.expires && cookie.expires.getTime() <= Date.now()) this.cookies.delete(cookie.name);
            else this.cookies.set(cookie.name, cookie.value);
        }
        return res;
    }
}

export const E2E_USER: DiscordSessionUser = { id: 'u1', username: 'tester', avatar: null, globalName: 'Tester' };

export const E2E_GUILDS: DiscordGuildRef[] = [
    { id: 'g1', name: 'Guild Uno', icon: null, owner: false, permissions: String(0x20) },
    { id: 'g2', name: 'Guild Dos', icon: null, owner: false, permissions: '0' },
];

export class FakeDiscordOAuth implements DiscordOAuth {
    public lastCode: string | null = null;
    public guilds: DiscordGuildRef[] = [...E2E_GUILDS];

    public async exchangeCode(code: string, _redirectUri: string): Promise<OAuthTokens> {
        this.lastCode = code;
        return { accessToken: 'tok-gestion', refreshToken: 'tok-refresco', expiresIn: 604800 };
    }

    public async refreshTokens(_refreshToken: string): Promise<OAuthTokens> {
        return { accessToken: 'tok-gestion', refreshToken: 'tok-refresco', expiresIn: 604800 };
    }

    public async getUser(_accessToken: string): Promise<DiscordSessionUser> {
        return E2E_USER;
    }

    public async getGuilds(_accessToken: string): Promise<DiscordGuildRef[]> {
        return this.guilds;
    }
}

export class FakeBotPresence implements BotPresence {
    public readonly botIn = new Set<string>(['g1', 'g2']);

    public async isBotInGuild(guildId: string): Promise<boolean> {
        return this.botIn.has(guildId);
    }
}

export function createPrismaDouble() {
    const double = {
        $connect: async (): Promise<void> => undefined,
        $disconnect: async (): Promise<void> => undefined,
        failReady: false,
        $queryRaw: async (): Promise<Array<{ ok: number }>> => {
            if (double.failReady) throw new Error('db caída');
            return [{ ok: 1 }];
        },
    };
    return double;
}

export type PrismaDouble = ReturnType<typeof createPrismaDouble>;

export interface TestApp {
    app: INestApplication;
    dispatch: Dispatch;
    oauth: FakeDiscordOAuth;
    presence: FakeBotPresence;
    prisma: PrismaDouble;
    cache: MemoryCache;
}

export async function createTestApp(extraProviders: Array<{ token: symbol; value: unknown }> = []): Promise<TestApp> {
    const config = toApiConfig(loadApiEnv({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
        DISCORD_CLIENT_ID: 'test-client',
        DISCORD_CLIENT_SECRET: 'test-secret',
        SESSION_SECRET: 'x'.repeat(32),
        PORT: '3399',
        PUBLIC_URL: 'http://localhost:3399',
        FRONTEND_URL: 'http://localhost:5173',
    }));
    const oauth = new FakeDiscordOAuth();
    const presence = new FakeBotPresence();
    const prisma = createPrismaDouble();
    const cache = new MemoryCache();
    const builder = Test.createTestingModule({ imports: [AppModule.forRoot(config)] })
        .overrideProvider(PrismaService).useValue(prisma)
        .overrideProvider(DISCORD_OAUTH).useValue(oauth)
        .overrideProvider(BOT_PRESENCE).useValue(presence)
        .overrideProvider(CACHE).useValue(cache)
        // Sin clientes Redis reales en tests (ni conexiones ni reintentos).
        .overrideProvider(REDIS).useValue({ quit: async () => undefined, disconnect: () => undefined });
    for (const { token, value } of extraProviders) {
        builder.overrideProvider(token).useValue(value);
    }
    const moduleRef = await builder.compile();
    const app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
    return { app, dispatch: app.getHttpAdapter().getInstance() as Dispatch, oauth, presence, prisma, cache };
}

/** Flujo login → callback con la sesión resultante en el jar. */
export async function loginAgent(agent: Jar): Promise<void> {
    const login = await agent.request({ url: '/auth/login' });
    if (login.statusCode !== 302) throw new Error(`login falló: ${login.statusCode}`);
    const state = new URL(login.headers.location as string).searchParams.get('state');
    const callback = await agent.request({ url: `/auth/callback?code=codigo-valido&state=${state}` });
    if (callback.statusCode !== 302) throw new Error(`callback falló: ${callback.statusCode} ${callback.body}`);
}

interface ModerationRow {
    warnLimit: number;
    autoAction: 'TIMEOUT' | 'KICK' | 'BAN';
    autoDuration: number | null;
}

export class FakeModerationConfigRepo implements ModerationConfigRepository {
    private readonly rows = new Map<string, ModerationRow>();

    public seed(guildId: string, row: ModerationRow): void {
        this.rows.set(guildId, { ...row });
    }

    public async getOrCreate(guildId: GuildId): Promise<ModerationConfig> {
        const found = this.rows.get(guildId);
        if (found) return this.toEntity(guildId, found);
        const created: ModerationRow = { warnLimit: 3, autoAction: 'TIMEOUT', autoDuration: null };
        this.rows.set(guildId, created);
        return this.toEntity(guildId, created);
    }

    public async save(config: ModerationConfig): Promise<ModerationConfig> {
        const row: ModerationRow = {
            warnLimit: config.warnLimit,
            autoAction: config.autoAction,
            autoDuration: config.autoDuration,
        };
        this.rows.set(config.guildId, row);
        return this.toEntity(config.guildId, row);
    }

    private toEntity(guildId: string, row: ModerationRow): ModerationConfig {
        return ModerationConfig.reconstitute(1, {
            guildId: asGuildId(guildId),
            warnLimit: row.warnLimit,
            autoAction: row.autoAction,
            autoDuration: row.autoDuration,
            createdAt: new Date(0),
            updatedAt: new Date(0),
        });
    }
}
