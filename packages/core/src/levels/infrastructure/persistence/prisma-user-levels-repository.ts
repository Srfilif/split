import type { PrismaClient, UserLevel as UserLevelRow } from '@prisma/client';
import type { GuildId, UserId } from '../../../shared/domain/types.js';
import type { ImportedLevel, UserLevelData, UserLevelsRepository } from '../../domain/ports.js';

function toData(row: UserLevelRow): UserLevelData {
    return { userId: row.userId, xp: row.xp, level: row.level, messageCount: row.messageCount };
}

export class PrismaUserLevelsRepository implements UserLevelsRepository {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async getOrCreate(guildId: GuildId, userId: UserId): Promise<UserLevelData> {
        const row = await this.prisma.userLevel.upsert({
            where: { guildId_userId: { guildId, userId } },
            update: {},
            create: { guildId, userId },
        });
        return toData(row);
    }

    public async addXp(guildId: GuildId, userId: UserId, xp: number, level: number): Promise<UserLevelData> {
        const row = await this.prisma.userLevel.update({
            where: { guildId_userId: { guildId, userId } },
            data: {
                xp: { increment: xp },
                level,
                messageCount: { increment: 1 },
                lastXpAt: new Date(),
            },
        });
        return toData(row);
    }

    public async setXp(guildId: GuildId, userId: UserId, xp: number, level: number): Promise<UserLevelData> {
        const row = await this.prisma.userLevel.update({
            where: { guildId_userId: { guildId, userId } },
            data: { xp, level },
        });
        return toData(row);
    }

    public async deleteUser(guildId: GuildId, userId: UserId): Promise<void> {
        await this.prisma.userLevel.deleteMany({ where: { guildId, userId } });
    }

    public async replaceAll(guildId: GuildId, entries: ImportedLevel[]): Promise<number> {
        const result = await this.prisma.$transaction([
            this.prisma.userLevel.deleteMany({ where: { guildId } }),
            this.prisma.userLevel.createMany({
                data: entries.map((entry) => ({ guildId, ...entry })),
                skipDuplicates: true,
            }),
        ]);
        return result[1].count;
    }

    public async getRank(guildId: GuildId, xp: number): Promise<number> {
        const better = await this.prisma.userLevel.count({
            where: { guildId, xp: { gt: xp } },
        });
        return better + 1;
    }

    public async leaderboard(
        guildId: GuildId,
        pageSize: number,
        skip: number,
    ): Promise<{ entries: UserLevelData[]; total: number }> {
        const [rows, total] = await Promise.all([
            this.prisma.userLevel.findMany({
                where: { guildId, xp: { gt: 0 } },
                orderBy: [{ xp: 'desc' }, { level: 'desc' }],
                take: pageSize,
                skip,
            }),
            this.prisma.userLevel.count({ where: { guildId, xp: { gt: 0 } } }),
        ]);
        return { entries: rows.map(toData), total };
    }
}
