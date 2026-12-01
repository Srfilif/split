import type { PrismaClient, StarboardEntry, StarboardSettings } from '@prisma/client';
import type { StarboardEntryData, StarboardRepository, StarboardSettingsData } from '../../domain/ports.js';
import { retryOnUniqueViolation } from '../../../shared/infrastructure/upsert-retry.js';

function toSettings(row: StarboardSettings): StarboardSettingsData {
    return {
        guildId: row.guildId,
        enabled: row.enabled,
        channelId: row.channelId,
        threshold: row.threshold,
        allowSelfStar: row.allowSelfStar,
    };
}

function toEntry(row: StarboardEntry): StarboardEntryData {
    return {
        guildId: row.guildId,
        sourceChannelId: row.sourceChannelId,
        sourceMessageId: row.sourceMessageId,
        authorId: row.authorId,
        starboardMessageId: row.starboardMessageId,
        starCount: row.starCount,
    };
}

export class PrismaStarboardRepository implements StarboardRepository {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async getSettings(guildId: string): Promise<StarboardSettingsData> {
        const row = await retryOnUniqueViolation(() =>
            this.prisma.starboardSettings.upsert({ where: { guildId }, update: {}, create: { guildId } }),
        );
        return toSettings(row);
    }

    public async updateSettings(
        guildId: string,
        patch: Partial<Omit<StarboardSettingsData, 'guildId'>>,
    ): Promise<StarboardSettingsData> {
        const row = await retryOnUniqueViolation(() =>
            this.prisma.starboardSettings.upsert({ where: { guildId }, update: patch, create: { guildId, ...patch } }),
        );
        return toSettings(row);
    }

    public async findEntry(guildId: string, sourceMessageId: string): Promise<StarboardEntryData | null> {
        const row = await this.prisma.starboardEntry.findUnique({
            where: { guildId_sourceMessageId: { guildId, sourceMessageId } },
        });
        return row ? toEntry(row) : null;
    }

    public async saveEntry(entry: StarboardEntryData): Promise<void> {
        const { guildId, sourceMessageId, ...rest } = entry;
        await retryOnUniqueViolation(() =>
            this.prisma.starboardEntry.upsert({
                where: { guildId_sourceMessageId: { guildId, sourceMessageId } },
                update: rest,
                create: { guildId, sourceMessageId, ...rest },
            }),
        );
    }
}
