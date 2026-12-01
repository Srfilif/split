import type { PrismaClient, TempVoiceSettings } from '@prisma/client';
import type { TempVoiceRepository, TempVoiceSettingsData } from '../../domain/ports.js';
import { retryOnUniqueViolation } from '../../../shared/infrastructure/upsert-retry.js';

function toSettings(row: TempVoiceSettings): TempVoiceSettingsData {
    return {
        guildId: row.guildId,
        enabled: row.enabled,
        triggerChannelId: row.triggerChannelId,
        categoryId: row.categoryId,
        nameTemplate: row.nameTemplate,
    };
}

export class PrismaTempVoiceRepository implements TempVoiceRepository {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async getSettings(guildId: string): Promise<TempVoiceSettingsData> {
        return toSettings(
            await retryOnUniqueViolation(() =>
                this.prisma.tempVoiceSettings.upsert({ where: { guildId }, update: {}, create: { guildId } }),
            ),
        );
    }

    public async updateSettings(
        guildId: string,
        patch: Partial<Omit<TempVoiceSettingsData, 'guildId'>>,
    ): Promise<TempVoiceSettingsData> {
        return toSettings(
            await retryOnUniqueViolation(() =>
                this.prisma.tempVoiceSettings.upsert({
                    where: { guildId },
                    update: patch,
                    create: { guildId, ...patch },
                }),
            ),
        );
    }

    public async registerChannel(guildId: string, channelId: string, ownerId: string): Promise<void> {
        await retryOnUniqueViolation(() =>
            this.prisma.tempVoiceChannel.upsert({
                where: { channelId },
                update: { ownerId },
                create: { guildId, channelId, ownerId },
            }),
        );
    }

    public async isTemporary(channelId: string): Promise<boolean> {
        return (await this.prisma.tempVoiceChannel.count({ where: { channelId } })) > 0;
    }

    public async unregisterChannel(channelId: string): Promise<boolean> {
        const { count } = await this.prisma.tempVoiceChannel.deleteMany({ where: { channelId } });
        return count > 0;
    }

    public async listChannels(guildId: string): Promise<string[]> {
        const rows = await this.prisma.tempVoiceChannel.findMany({ where: { guildId }, select: { channelId: true } });
        return rows.map((r) => r.channelId);
    }
}
