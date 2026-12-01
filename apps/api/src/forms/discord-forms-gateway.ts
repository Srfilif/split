import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ApiConfig } from '@split/config';
import { API_CONFIG } from '../api-config.js';
import { DISCORD_API } from '../auth/discord-oauth.js';

export const FORMS_DISCORD = Symbol('FORMS_DISCORD');

export interface FormsDiscordGateway {
    /** null = no se pudo comprobar (sin token, bot fuera, error de red). */
    getMember(guildId: string, userId: string): Promise<{ isMember: boolean; roleIds: string[] } | null>;
    isBanned(guildId: string, userId: string): Promise<boolean | null>;
    getGuild(guildId: string): Promise<{ name: string; icon: string | null } | null>;
}

const GUILD_CACHE_MS = 5 * 60 * 1000;

/** Consultas a Discord con el token del bot (membresía, bans e identidad del servidor). */
@Injectable()
export class RestFormsDiscordGateway implements FormsDiscordGateway {
    private readonly logger = new Logger(RestFormsDiscordGateway.name);
    private readonly botToken: string;
    private readonly guilds = new Map<string, { at: number; value: { name: string; icon: string | null } }>();

    public constructor(@Inject(API_CONFIG) config: ApiConfig) {
        this.botToken = config.BOT_TOKEN;
    }

    private async call(path: string): Promise<Response | null> {
        if (!this.botToken) return null;
        try {
            return await fetch(`${DISCORD_API}${path}`, {
                headers: { Authorization: `Bot ${this.botToken}` },
                signal: AbortSignal.timeout(8000),
            });
        } catch (error) {
            this.logger.warn(`Discord ${path}: ${(error as Error).message}`);
            return null;
        }
    }

    public async getMember(guildId: string, userId: string): Promise<{ isMember: boolean; roleIds: string[] } | null> {
        const res = await this.call(`/guilds/${guildId}/members/${userId}`);
        if (!res) return null;
        if (res.status === 404) return { isMember: false, roleIds: [] };
        if (!res.ok) return null;
        const body = (await res.json()) as { roles?: unknown };
        const roleIds = Array.isArray(body.roles)
            ? body.roles.filter((role): role is string => typeof role === 'string')
            : [];
        return { isMember: true, roleIds };
    }

    public async isBanned(guildId: string, userId: string): Promise<boolean | null> {
        const res = await this.call(`/guilds/${guildId}/bans/${userId}`);
        if (!res) return null;
        if (res.status === 404) return false;
        return res.ok ? true : null;
    }

    public async getGuild(guildId: string): Promise<{ name: string; icon: string | null } | null> {
        const cached = this.guilds.get(guildId);
        if (cached && Date.now() - cached.at < GUILD_CACHE_MS) return cached.value;
        const res = await this.call(`/guilds/${guildId}`);
        if (!res?.ok) return null;
        const body = (await res.json()) as { name?: string; icon?: string | null };
        if (typeof body.name !== 'string') return null;
        const value = { name: body.name, icon: body.icon ?? null };
        this.guilds.set(guildId, { at: Date.now(), value });
        return value;
    }
}
