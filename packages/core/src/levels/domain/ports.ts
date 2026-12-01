/**
 * Puertos del contexto de niveles.
 */
import type { GuildId, UserId } from '../../shared/domain/types.js';

export interface UserLevelData {
    userId: string;
    xp: number;
    level: number;
    messageCount: number;
}

export interface ImportedLevel {
    userId: string;
    xp: number;
    level: number;
    messageCount: number;
}

export interface UserLevelsRepository {
    getOrCreate(guildId: GuildId, userId: UserId): Promise<UserLevelData>;
    addXp(guildId: GuildId, userId: UserId, xp: number, level: number): Promise<UserLevelData>;
    setXp(guildId: GuildId, userId: UserId, xp: number, level: number): Promise<UserLevelData>;
    deleteUser(guildId: GuildId, userId: UserId): Promise<void>;
    /** Sustituye TODOS los niveles del servidor por los dados (importaciones). */
    replaceAll(guildId: GuildId, entries: ImportedLevel[]): Promise<number>;
    getRank(guildId: GuildId, xp: number): Promise<number>;
    leaderboard(guildId: GuildId, pageSize: number, skip: number): Promise<{ entries: UserLevelData[]; total: number }>;
}

/** Cooldowns de XP en memoria (un proceso; la fase 6 no los centralizó). */
export interface XpCooldownStore {
    /** true si puede recibir XP (y marca); false si está en cooldown. */
    checkAndMark(key: string, cooldownMs: number, now: number): boolean;
}
