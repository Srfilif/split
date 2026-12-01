import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ApiConfig } from '@split/config';
import { API_CONFIG } from '../api-config.js';
import { DISCORD_API } from '../auth/discord-oauth.js';

export const GUILD_STRUCTURE = Symbol('GUILD_STRUCTURE');

export interface StructureChannel {
    id: string;
    name: string;
    type: number;
    parentId: string | null;
    position: number;
}

export interface StructureCategory {
    id: string;
    name: string;
}

export interface StructureRole {
    id: string;
    name: string;
    color: number;
    position: number;
    managed: boolean;
    everyone: boolean;
}

export interface GuildStructureData {
    channels: StructureChannel[];
    categories: StructureCategory[];
    roles: StructureRole[];
    memberCount: number | null;
}

export interface GuildStructureProvider {
    getStructure(guildId: string): Promise<GuildStructureData>;
}

const TEXT_CHANNEL_TYPES = new Set([0, 5]);
const CATEGORY_TYPE = 4;
const EMPTY_STRUCTURE: GuildStructureData = { channels: [], categories: [], roles: [], memberCount: null };

interface RawChannel {
    id: string;
    name: string;
    type: number;
    parent_id?: string | null;
    position?: number;
}

interface RawRole {
    id: string;
    name: string;
    color?: number;
    position?: number;
    managed?: boolean;
}

interface RawGuild {
    approximate_member_count?: number;
}

/**
 * Estructura vía REST del bot (sin caché de cliente). Falla a vacío, como
 * legacy. Mejora: memberCount en vivo vía ?with_counts=true (legacy: null).
 */
@Injectable()
export class RestGuildStructure implements GuildStructureProvider {
    private readonly logger = new Logger(RestGuildStructure.name);
    private readonly botToken: string;

    public constructor(@Inject(API_CONFIG) config: ApiConfig) {
        this.botToken = config.BOT_TOKEN;
    }

    public async getStructure(guildId: string): Promise<GuildStructureData> {
        if (!this.botToken) return EMPTY_STRUCTURE;
        try {
            const [rawChannels, rawRoles, rawGuild] = await Promise.all([
                this.get<RawChannel[]>(`/guilds/${guildId}/channels`),
                this.get<RawRole[]>(`/guilds/${guildId}/roles`),
                this.get<RawGuild>(`/guilds/${guildId}?with_counts=true`),
            ]);
            const channels = rawChannels
                .filter((channel) => TEXT_CHANNEL_TYPES.has(channel.type))
                .map((channel) => ({
                    id: channel.id,
                    name: channel.name,
                    type: channel.type,
                    parentId: channel.parent_id ?? null,
                    position: channel.position ?? 0,
                }))
                .sort((a, b) => a.position - b.position);
            const categories = rawChannels
                .filter((channel) => channel.type === CATEGORY_TYPE)
                .map((channel) => ({ id: channel.id, name: channel.name }));
            const roles = rawRoles
                .filter((role) => role.id !== guildId && !role.managed)
                .map((role) => ({
                    id: role.id,
                    name: role.name,
                    color: role.color ?? 0,
                    position: role.position ?? 0,
                    managed: Boolean(role.managed),
                    everyone: role.id === guildId,
                }))
                .sort((a, b) => b.position - a.position);
            return { channels, categories, roles, memberCount: rawGuild.approximate_member_count ?? null };
        } catch (error) {
            this.logger.warn(
                `Estructura de ${guildId} no disponible: ${error instanceof Error ? error.message : String(error)}`,
            );
            return EMPTY_STRUCTURE;
        }
    }

    private async get<T>(path: string): Promise<T> {
        const res = await fetch(`${DISCORD_API}${path}`, {
            headers: { Authorization: `Bot ${this.botToken}` },
        });
        if (!res.ok) throw new Error(`Discord Bot API ${path} falló (${res.status})`);
        return (await res.json()) as T;
    }
}
