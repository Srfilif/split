/**
 * Acceso a datos de sugerencias (réplica tipada de suggestionRepository settings/count).
 */
import type { PrismaClient } from '@prisma/client';

export interface SuggestionSettingsData {
    enabled: boolean;
    channelId: string | null;
    logChannelId: string | null;
    staffRoleId: string | null;
    autoApprove: boolean;
}

export interface SuggestionSettingsPatch {
    enabled?: boolean;
    channelId?: string | null;
    logChannelId?: string | null;
    staffRoleId?: string | null;
    autoApprove?: boolean;
}

export interface SuggestionCounts {
    PENDING: number;
    APPROVED: number;
    REJECTED: number;
}

export interface SuggestionSettingsStore {
    getSettings(guildId: string): Promise<SuggestionSettingsData>;
    updateSettings(guildId: string, patch: SuggestionSettingsPatch): Promise<void>;
    countByStatus(guildId: string): Promise<SuggestionCounts>;
}

export class PrismaSuggestionSettingsStore implements SuggestionSettingsStore {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async getSettings(guildId: string): Promise<SuggestionSettingsData> {
        const s = await this.prisma.suggestionSettings.upsert({
            where: { guildId },
            update: {},
            create: { guildId },
        });
        return {
            enabled: s.enabled,
            channelId: s.channelId ?? null,
            logChannelId: s.logChannelId ?? null,
            staffRoleId: s.staffRoleId ?? null,
            autoApprove: s.autoApprove,
        };
    }

    public async updateSettings(guildId: string, patch: SuggestionSettingsPatch): Promise<void> {
        await this.prisma.suggestionSettings.upsert({
            where: { guildId },
            update: { ...patch, updatedAt: new Date() },
            create: { guildId, ...patch },
        });
    }

    public async countByStatus(guildId: string): Promise<SuggestionCounts> {
        const rows = await this.prisma.suggestion.groupBy({
            by: ['status'],
            where: { guildId },
            _count: { status: true },
        });
        const result: SuggestionCounts = { PENDING: 0, APPROVED: 0, REJECTED: 0 };
        for (const row of rows) result[row.status] = row._count.status;
        return result;
    }
}
