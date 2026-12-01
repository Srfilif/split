import { Inject, Injectable } from '@nestjs/common';
import type { ApiConfig } from '@split/config';
import { API_CONFIG } from '../api-config.js';
import {
    ApiException,
    BotMissingException,
    ForbiddenApiException,
    GuildNotFoundException,
    UnauthorizedApiException,
    ValidationException,
} from '../common/http/api-exceptions.js';
import { verifySessionCookie } from './session-cookie.js';
import type { SessionStore } from './session-store.js';
import { SESSION_STORE } from './session-store.js';
import type { StateStore } from './state-store.js';
import { STATE_STORE } from './state-store.js';
import type { DiscordGuildRef, SessionData } from './session.types.js';
import type { DiscordOAuth } from './discord-oauth.js';
import { DISCORD_OAUTH, DiscordUnauthorizedError, buildAuthorizeUrl, canManageGuild } from './discord-oauth.js';
import type { BotPresence } from './bot-presence.js';
import { BOT_PRESENCE } from './bot-presence.js';

const GUILDS_CACHE_MS = 60 * 1000;

/** Ruta interna a la que volver tras el login: solo rutas relativas simples (nunca otro dominio). */
export function safeReturnPath(value: string | undefined): string | null {
    if (!value || value.length > 200) return null;
    return /^\/(?!\/)[A-Za-z0-9/_\-.]*$/.test(value) ? value : null;
}

@Injectable()
export class AuthService {
    private readonly config: ApiConfig;
    private readonly sessions: SessionStore;
    private readonly states: StateStore;
    private readonly oauth: DiscordOAuth;
    private readonly presence: BotPresence;

    public constructor(
        @Inject(API_CONFIG) config: ApiConfig,
        @Inject(SESSION_STORE) sessions: SessionStore,
        @Inject(STATE_STORE) states: StateStore,
        @Inject(DISCORD_OAUTH) oauth: DiscordOAuth,
        @Inject(BOT_PRESENCE) presence: BotPresence,
    ) {
        this.config = config;
        this.sessions = sessions;
        this.states = states;
        this.oauth = oauth;
        this.presence = presence;
    }

    public async loginUrl(returnTo?: string): Promise<string> {
        const state = await this.states.create(safeReturnPath(returnTo) ?? '/dashboard');
        return buildAuthorizeUrl({
            clientId: this.config.DISCORD_CLIENT_ID,
            redirectUri: this.config.callbackUrl,
            state,
        });
    }

    public async handleCallback(
        code: string | undefined,
        state: string | undefined,
    ): Promise<{ sid: string; redirect: string }> {
        const saved = typeof state === 'string' ? await this.states.consume(state) : null;
        if (!code || !saved) {
            throw new ValidationException(
                [{ path: !code ? 'code' : 'state', message: 'Sesión de login inválida o expirada' }],
                'Sesión de login inválida o expirada',
            );
        }
        let tokens;
        try {
            tokens = await this.oauth.exchangeCode(code, this.config.callbackUrl);
        } catch {
            throw new ApiException('INTERNAL', 'Error iniciando sesión con Discord');
        }
        const user = await this.oauth.getUser(tokens.accessToken);
        const sid = await this.sessions.create({
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken,
            expiresIn: tokens.expiresIn,
            user,
        });
        return { sid, redirect: saved.redirect };
    }

    public async logout(sid: string | null): Promise<void> {
        if (sid) await this.sessions.destroy(sid);
    }

    public async sessionFromCookie(
        cookieValue: string | undefined,
    ): Promise<{ sid: string; session: SessionData } | null> {
        const sid = verifySessionCookie(cookieValue, this.config.SESSION_SECRET);
        if (!sid) return null;
        const session = await this.sessions.get(sid);
        if (!session) return null;
        try {
            await this.ensureFreshToken(session);
            await this.sessions.touch(sid, session);
        } catch {
            await this.sessions.destroy(sid);
            return null;
        }
        return { sid, session };
    }

    public async listManageableGuilds(sid: string, session: SessionData): Promise<DiscordGuildRef[]> {
        const guilds = await this.listUserGuilds(sid, session);
        return guilds.filter((guild) => canManageGuild(guild));
    }

    public async resolveGuildAccess(
        sid: string,
        session: SessionData,
        guildId: string,
    ): Promise<{ guild: DiscordGuildRef }> {
        const guilds = await this.listUserGuilds(sid, session);
        const guild = guilds.find((entry) => entry.id === guildId);
        if (!guild) throw new GuildNotFoundException();
        if (!canManageGuild(guild)) throw new ForbiddenApiException();
        if (!(await this.presence.isBotInGuild(guildId))) throw new BotMissingException();
        return { guild };
    }

    private async listUserGuilds(sid: string, session: SessionData): Promise<DiscordGuildRef[]> {
        const now = Date.now();
        if (session.guildsCache && now - session.guildsFetchedAt < GUILDS_CACHE_MS) return session.guildsCache;
        try {
            const guilds = await this.oauth.getGuilds(session.accessToken);
            session.guildsCache = guilds;
            session.guildsFetchedAt = now;
            await this.sessions.touch(sid, session);
            return guilds;
        } catch (error) {
            if (error instanceof DiscordUnauthorizedError) {
                throw new UnauthorizedApiException('Sesión expirada, inicia sesión de nuevo');
            }
            throw error;
        }
    }

    /** Refresca el access token si está por expirar (margen de 60s). */
    private async ensureFreshToken(session: SessionData): Promise<void> {
        if (Date.now() < session.expiresAt - 60_000) return;
        if (!session.refreshToken) return;
        const tokens = await this.oauth.refreshTokens(session.refreshToken);
        session.accessToken = tokens.accessToken;
        session.refreshToken = tokens.refreshToken ?? session.refreshToken;
        session.expiresAt = Date.now() + (tokens.expiresIn ?? 604800) * 1000;
    }
}
