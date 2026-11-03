/**
 * Adaptador Prisma del repositorio de warnings.
 */
import type { PrismaClient } from '@prisma/client';
import type { GuildId, UserId } from '../../../../shared/domain/types.js';
import type { Warning } from '../../domain/warning.js';
import type { ModerationCase } from '../../domain/moderation-case.js';
import type { WarningRepository } from '../../domain/ports.js';
import { toModerationCase, toWarning } from './mappers.js';

export class PrismaWarningRepository implements WarningRepository {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async create(caseId: number, guildId: GuildId, userId: UserId): Promise<Warning> {
        const row = await this.prisma.warning.create({ data: { caseId, guildId, userId } });
        return toWarning(row);
    }

    public async findActiveByUser(
        guildId: GuildId,
        userId: UserId,
    ): Promise<Array<{ warning: Warning; case: ModerationCase }>> {
        const rows = await this.prisma.warning.findMany({
            where: { guildId, userId, active: true },
            orderBy: { createdAt: 'desc' },
            include: { case: true },
        });
        return rows.map((row) => ({ warning: toWarning(row), case: toModerationCase(row.case) }));
    }

    public countActiveByUser(guildId: GuildId, userId: UserId): Promise<number> {
        return this.prisma.warning.count({ where: { guildId, userId, active: true } });
    }

    public async deactivateByCaseId(caseId: number): Promise<void> {
        await this.prisma.warning.update({
            where: { caseId },
            data: { active: false, updatedAt: new Date() },
        });
    }

    public async clearByUser(guildId: GuildId, userId: UserId): Promise<number> {
        const result = await this.prisma.warning.updateMany({
            where: { guildId, userId, active: true },
            data: { active: false, updatedAt: new Date() },
        });
        return result.count;
    }
}
