/**
 * Adaptador Prisma del repositorio de configuración de moderación.
 */
import type { PrismaClient } from '@prisma/client';
import type { GuildId } from '../../../../shared/domain/types.js';
import type { ModerationConfig } from '../../domain/moderation-config.js';
import type { ModerationConfigRepository } from '../../domain/ports.js';
import { toModerationConfig } from './mappers.js';

export class PrismaModerationConfigRepository implements ModerationConfigRepository {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async getOrCreate(guildId: GuildId): Promise<ModerationConfig> {
        const row = await this.prisma.moderationConfig.upsert({
            where: { guildId },
            update: {},
            create: { guildId },
        });
        return toModerationConfig(row);
    }

    public async save(config: ModerationConfig): Promise<ModerationConfig> {
        const row = await this.prisma.moderationConfig.update({
            where: { guildId: config.guildId },
            data: {
                warnLimit: config.warnLimit,
                autoAction: config.autoAction,
                autoDuration: config.autoDuration,
                updatedAt: new Date(),
            },
        });
        return toModerationConfig(row);
    }
}
