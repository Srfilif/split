import type { PrismaClient } from '@prisma/client';
import type {
    AutomodStrikeRepository,
    AutomodWhitelistWordRepository,
    NewStrikeData,
    StrikeData,
    StrikeQuery,
} from '../../domain/ports.js';

export class PrismaAutomodStrikeRepository implements AutomodStrikeRepository {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async add(data: NewStrikeData): Promise<void> {
        await this.prisma.autoModStrike.create({ data });
    }

    public async list(guildId: string, query: StrikeQuery): Promise<{ strikes: StrikeData[]; total: number }> {
        const where = { guildId, ...(query.userId ? { userId: query.userId } : {}) };
        const [strikes, total] = await Promise.all([
            this.prisma.autoModStrike.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                take: query.limit ?? 20,
                skip: query.skip ?? 0,
            }),
            this.prisma.autoModStrike.count({ where }),
        ]);
        return { strikes, total };
    }

    public async clear(guildId: string, userId: string): Promise<number> {
        const { count } = await this.prisma.autoModStrike.deleteMany({ where: { guildId, userId } });
        return count;
    }
}

export class PrismaAutomodWhitelistWordRepository implements AutomodWhitelistWordRepository {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async list(guildId: string): Promise<string[]> {
        const rows = await this.prisma.autoModWhitelistWord.findMany({ where: { guildId } });
        return rows.map((r) => r.word);
    }
}
