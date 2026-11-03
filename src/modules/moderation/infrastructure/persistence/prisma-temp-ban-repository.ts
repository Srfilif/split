/**
 * Adaptador Prisma del repositorio de baneos temporales.
 */
import type { PrismaClient } from '@prisma/client';
import type { GuildId, UserId } from '../../../../shared/domain/types.js';
import type { NewTempBanProps, TempBan } from '../../domain/temp-ban.js';
import type { TempBanRepository } from '../../domain/ports.js';
import { toTempBan } from './mappers.js';

export class PrismaTempBanRepository implements TempBanRepository {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async create(input: NewTempBanProps): Promise<TempBan> {
        const row = await this.prisma.tempBan.create({
            data: {
                guildId: input.guildId,
                userId: input.userId,
                moderatorId: input.moderatorId,
                reason: input.reason,
                expiresAt: input.expiresAt,
            },
        });
        return toTempBan(row);
    }

    public async findExpired(limit: number): Promise<TempBan[]> {
        const rows = await this.prisma.tempBan.findMany({
            where: { completed: false, expiresAt: { lte: new Date() } },
            orderBy: { expiresAt: 'asc' },
            take: limit,
        });
        return rows.map(toTempBan);
    }

    public async save(tempBan: TempBan): Promise<TempBan> {
        const row = await this.prisma.tempBan.update({
            where: { id: tempBan.id },
            data: { completed: tempBan.isCompleted },
        });
        return toTempBan(row);
    }

    public async cancelActive(guildId: GuildId, userId: UserId): Promise<TempBan | null> {
        const existing = await this.prisma.tempBan.findFirst({
            where: { guildId, userId, completed: false },
        });
        if (!existing) return null;
        const row = await this.prisma.tempBan.update({
            where: { id: existing.id },
            data: { completed: true },
        });
        return toTempBan(row);
    }
}
