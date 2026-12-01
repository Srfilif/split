/**
 * Acceso a datos de niveles (réplica tipada de levelRepository settings/rewards).
 */
import { Prisma } from '@prisma/client';
import type { PrismaClient } from '@prisma/client';

export interface LevelRewardData {
    level: number;
    roleId: string;
}

export type AnnounceMode = 'DISABLED' | 'CURRENT' | 'CHANNEL' | 'DM';

/** JSON opaco (plantilla de mensaje y tarjeta de rango): lo validan la API y el bot con @split/contracts. */
export type JsonObject = Record<string, unknown>;

export interface LevelsSettingsData {
    enabled: boolean;
    xpPerMessage: number;
    cooldownSeconds: number;
    announceChannelId: string | null;
    noXpRoles: string[];
    noXpChannels: string[];
    xpRate: number;
    rewardMode: 'STACK' | 'REPLACE';
    removeOnLevelDown: boolean;
    resetOnLeave: boolean;
    announceMode: AnnounceMode;
    announceMessage: string | null;
    announceEmbedEnabled: boolean;
    announceTemplate: JsonObject | null;
    noXpRolesMode: 'deny' | 'allow';
    noXpChannelsMode: 'deny' | 'allow';
    voiceXpEnabled: boolean;
    voiceXpPerMinute: number;
    rankCard: JsonObject | null;
}

export interface LevelsSettingsPatch {
    enabled?: boolean;
    xpPerMessage?: number;
    cooldownSeconds?: number;
    announceChannelId?: string | null;
    noXpRoles?: string[];
    noXpChannels?: string[];
    xpRate?: number;
    rewardMode?: 'STACK' | 'REPLACE';
    removeOnLevelDown?: boolean;
    resetOnLeave?: boolean;
    announceMode?: AnnounceMode;
    announceMessage?: string | null;
    announceEmbedEnabled?: boolean;
    announceTemplate?: JsonObject | null;
    noXpRolesMode?: 'deny' | 'allow';
    noXpChannelsMode?: 'deny' | 'allow';
    voiceXpEnabled?: boolean;
    voiceXpPerMinute?: number;
    rankCard?: JsonObject | null;
}

export interface LevelsSettingsStore {
    getSettings(guildId: string): Promise<LevelsSettingsData>;
    updateSettings(guildId: string, patch: LevelsSettingsPatch): Promise<void>;
    listRewards(guildId: string): Promise<LevelRewardData[]>;
    upsertReward(guildId: string, level: number, roleId: string): Promise<void>;
    deleteReward(guildId: string, level: number): Promise<void>;
}

const ANNOUNCE_MODES: AnnounceMode[] = ['DISABLED', 'CURRENT', 'CHANNEL', 'DM'];

/** Json nullable de Prisma: null explícito se guarda como DbNull. */
function toPrisma(patch: LevelsSettingsPatch) {
    const { announceTemplate, rankCard, ...rest } = patch;
    const json = (value: JsonObject | null) => (value === null ? Prisma.DbNull : (value as Prisma.InputJsonValue));
    return {
        ...rest,
        ...(announceTemplate === undefined ? {} : { announceTemplate: json(announceTemplate) }),
        ...(rankCard === undefined ? {} : { rankCard: json(rankCard) }),
    };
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
            xpRate: s.xpRate,
            rewardMode: s.rewardMode === 'REPLACE' ? 'REPLACE' : 'STACK',
            removeOnLevelDown: s.removeOnLevelDown,
            resetOnLeave: s.resetOnLeave,
            announceMode: ANNOUNCE_MODES.includes(s.announceMode as AnnounceMode)
                ? (s.announceMode as AnnounceMode)
                : 'CURRENT',
            announceMessage: s.announceMessage ?? null,
            announceEmbedEnabled: s.announceEmbedEnabled,
            announceTemplate: (s.announceTemplate ?? null) as JsonObject | null,
            noXpRolesMode: s.noXpRolesMode === 'allow' ? 'allow' : 'deny',
            noXpChannelsMode: s.noXpChannelsMode === 'allow' ? 'allow' : 'deny',
            voiceXpEnabled: s.voiceXpEnabled,
            voiceXpPerMinute: s.voiceXpPerMinute,
            rankCard: (s.rankCard ?? null) as JsonObject | null,
        };
    }

    public async updateSettings(guildId: string, patch: LevelsSettingsPatch): Promise<void> {
        await this.prisma.levelSettings.upsert({
            where: { guildId },
            update: { ...toPrisma(patch), updatedAt: new Date() },
            create: { guildId, ...toPrisma(patch) },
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
