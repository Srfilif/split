import { Inject, Injectable } from '@nestjs/common';
import { sessionUserSchema } from '@split/contracts';
import type { ApiConfig } from '@split/config';
import { API_CONFIG } from '../api-config.js';
import type { DiscordGuildRef, DiscordSessionUser } from './session.types.js';

export const DISCORD_OAUTH = Symbol('DISCORD_OAUTH');
export const DISCORD_API = 'https://discord.com/api/v10';
const DISCORD_AUTHORIZE = 'https://discord.com/oauth2/authorize';
const DISCORD_TOKEN_URL = 'https://discord.com/api/oauth2/token';

export interface OAuthTokens {
    accessToken: string;
    refreshToken: string | null;
    expiresIn: number;
}

/** Discord respondió 401: el token ya no vale. */
export class DiscordUnauthorizedError extends Error {
    public constructor() {
        super('Token de Discord expirado');
        this.name = 'DiscordUnauthorizedError';
    }
}

export interface DiscordOAuth {
    exchangeCode(code: string, redirectUri: string): Promise<OAuthTokens>;
    refreshTokens(refreshToken: string): Promise<OAuthTokens>;
    getUser(accessToken: string): Promise<DiscordSessionUser>;
    getGuilds(accessToken: string): Promise<DiscordGuildRef[]>;
}

export function buildAuthorizeUrl(input: { clientId: string; redirectUri: string; state: string }): string {
    const params = new URLSearchParams({
        client_id: input.clientId,
        redirect_uri: input.redirectUri,
        response_type: 'code',
        scope: 'identify guilds',
        state: input.state,
        prompt: 'none',
    });
    return `${DISCORD_AUTHORIZE}?${params.toString()}`;
}

const MANAGE_GUILD_BIT = 0x20n;

export function canManageGuild(guild: { owner?: boolean; permissions?: string } | null): boolean {
    if (!guild) return false;
    if (guild.owner) return true;
    try {
        return (BigInt(guild.permissions ?? '0') & MANAGE_GUILD_BIT) === MANAGE_GUILD_BIT;
    } catch {
        return false;
    }
}

interface RawTokenResponse {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
}

@Injectable()
export class FetchDiscordOAuth implements DiscordOAuth {
    private readonly clientId: string;
    private readonly clientSecret: string;

    public constructor(@Inject(API_CONFIG) config: ApiConfig) {
        this.clientId = config.DISCORD_CLIENT_ID;
        this.clientSecret = config.DISCORD_CLIENT_SECRET;
    }

    public async exchangeCode(code: string, redirectUri: string): Promise<OAuthTokens> {
        return this.requestTokens({
            grant_type: 'authorization_code',
            code,
            redirect_uri: redirectUri,
        });
    }

    public async refreshTokens(refreshToken: string): Promise<OAuthTokens> {
        return this.requestTokens({ grant_type: 'refresh_token', refresh_token: refreshToken });
    }

    public async getUser(accessToken: string): Promise<DiscordSessionUser> {
        const raw = (await this.api('/users/@me', accessToken)) as {
            id: string;
            username: string;
            avatar?: string | null;
            global_name?: string | null;
        };
        return sessionUserSchema.parse({
            id: raw.id,
            username: raw.username,
            avatar: raw.avatar ?? null,
            globalName: raw.global_name ?? null,
        });
    }

    public async getGuilds(accessToken: string): Promise<DiscordGuildRef[]> {
        const raw = (await this.api('/users/@me/guilds', accessToken)) as Array<{
            id: string;
            name: string;
            icon?: string | null;
            owner?: boolean;
            permissions?: string;
        }>;
        return raw.map((guild) => ({
            id: guild.id,
            name: guild.name,
            icon: guild.icon ?? null,
            owner: Boolean(guild.owner),
            permissions: guild.permissions ?? '0',
        }));
    }

    private async requestTokens(params: Record<string, string>): Promise<OAuthTokens> {
        const body = new URLSearchParams({
            client_id: this.clientId,
            client_secret: this.clientSecret,
            ...params,
        });
        const res = await fetch(DISCORD_TOKEN_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: body.toString(),
        });
        if (!res.ok) {
            const text = await res.text().catch(() => '');
            throw new Error(`Discord token request falló (${res.status}): ${text.slice(0, 200)}`);
        }
        const tokens = (await res.json()) as RawTokenResponse;
        return {
            accessToken: tokens.access_token,
            refreshToken: tokens.refresh_token ?? null,
            expiresIn: tokens.expires_in ?? 604800,
        };
    }

    private async api(path: string, accessToken: string): Promise<unknown> {
        const res = await fetch(`${DISCORD_API}${path}`, {
            headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (res.status === 401) throw new DiscordUnauthorizedError();
        if (!res.ok) throw new Error(`Discord API ${path} falló (${res.status})`);
        return res.json() as Promise<unknown>;
    }
}
