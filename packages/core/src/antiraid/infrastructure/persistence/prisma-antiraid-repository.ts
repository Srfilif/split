import type { AntiRaidSettings, PrismaClient } from '@prisma/client';
import type { AntiRaidRepository, AntiRaidSettingsData } from '../../domain/ports.js';
import { isAction } from '../../domain/antiraid.js';
import { retryOnUniqueViolation } from '../../../shared/infrastructure/upsert-retry.js';

function toData(row: AntiRaidSettings): AntiRaidSettingsData {
    return {
        guildId: row.guildId,
        enabled: row.enabled,
        joinThreshold: row.joinThreshold,
        windowSeconds: row.windowSeconds,
        action: isAction(row.action) ? row.action : 'ALERT',
        alertChannelId: row.alertChannelId,
    };
}

export class PrismaAntiRaidRepository implements AntiRaidRepository {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async getSettings(guildId: string): Promise<AntiRaidSettingsData> {
        return toData(
            await retryOnUniqueViolation(() =>
                this.prisma.antiRaidSettings.upsert({ where: { guildId }, update: {}, create: { guildId } }),
            ),
        );
    }

    public async updateSettings(
        guildId: string,
        patch: Partial<Omit<AntiRaidSettingsData, 'guildId'>>,
    ): Promise<AntiRaidSettingsData> {
        return toData(
            await retryOnUniqueViolation(() =>
                this.prisma.antiRaidSettings.upsert({
                    where: { guildId },
                    update: patch,
                    create: { guildId, ...patch },
                }),
            ),
        );
    }
}
