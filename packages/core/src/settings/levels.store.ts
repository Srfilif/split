/**
 * Acceso a datos de niveles (réplica tipada de levelRepository settings/rewards).
 */
import type { PrismaClient } from '@prisma/client';

export interface LevelRewardData {
    level: number;
    roleId: string;
}

export interface LevelsSettingsData {
    enabled: boolean;
    xpPerMessage: number;
    cooldownSeconds: number;
    announceChannelId: string | null;
    noXpRoles: string[];
    noXpChannels: string[];
}

export interface LevelsSettingsPatch {
    enabled?: boolean;
    xpPerMessage?: number;
    cooldownSeconds?: number;
    announceChannelId?: string | null;
    noXpRoles?: string[];
    noXpChannels?: string[];
}

export interface LevelsSettingsStore {
    getSettings(guildId: string): Promise<LevelsSettingsData>;
    updateSettings(guildId: string, patch: LevelsSettingsPatch): Promise<void>;
    listRewards(guildId: string): Promise<LevelRewardData[]>;
    upsertReward(guildId: string, level: number, roleId: string): Promise<void>;
    deleteReward(guildId: string, level: number): Promise<void>;
}

function stringList(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is string => typeof item === 'string');
}

export class PrismaLevelsSettingsStore implements LevelsSettingsStore {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async getSettings(guildId: string): Promise<LevelsSettingsData> {
        const s = await this.prisma.levelSettings.upsert({
            where: { guildId },
            update: {},
            create: { guildId },
        });
        return {
            enabled: s.enabled,
            xpPerMessage: s.xpPerMessage,
            cooldownSeconds: s.cooldownSeconds,
            announceChannelId: s.announceChannelId ?? null,
            noXpRoles: stringList(s.noXpRoles),
            noXpChannels: stringList(s.noXpChannels),
        };
    }

    public async updateSettings(guildId: string, patch: LevelsSettingsPatch): Promise<void> {
        await this.prisma.levelSettings.upsert({
            where: { guildId },
            update: { ...patch, updatedAt: new Date() },
            create: { guildId, ...patch },
        });
    }

    public async listRewards(guildId: string): Promise<LevelRewardData[]> {
        const rows = await this.prisma.levelReward.findMany({
            where: { guildId },
            orderBy: { level: 'asc' },
        });
        return rows.map((row) => ({ level: row.level, roleId: row.roleId }));
    }

    public async upsertReward(guildId: string, level: number, roleId: string): Promise<void> {
        const settings = await this.prisma.levelSettings.upsert({
            where: { guildId },
            update: {},
            create: { guildId },
        });
        await this.prisma.levelReward.upsert({
            where: { settingsId_level: { settingsId: settings.id, level } },
            update: { roleId },
            create: { guildId, settingsId: settings.id, level, roleId },
        });
    }

    public async deleteReward(guildId: string, level: number): Promise<void> {
        await this.prisma.levelReward.deleteMany({ where: { guildId, level } });
    }
}
