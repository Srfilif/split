import type { PrismaClient } from '@prisma/client';
import type { GiveawayData, GiveawayRepository, GiveawaySummary, NewGiveawayData } from '../../domain/ports.js';

interface GiveawayRow {
    id: number;
    guildId: string;
    channelId: string;
    messageId: string;
    prize: string;
    winnerCount: number;
    hostId: string;
    requiredRoleId: string | null;
    endsAt: Date;
    ended: boolean;
    endedAt: Date | null;
    winners: unknown;
}

function stringList(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is string => typeof item === 'string');
}

function toSummary(row: GiveawayRow): GiveawaySummary {
    return {
        id: row.id,
        guildId: row.guildId,
        channelId: row.channelId,
        messageId: row.messageId,
        prize: row.prize,
        winnerCount: row.winnerCount,
        hostId: row.hostId,
        requiredRoleId: row.requiredRoleId,
        endsAt: row.endsAt,
        ended: row.ended,
        endedAt: row.endedAt,
        winners: stringList(row.winners),
    };
}

export class PrismaGiveawayRepository implements GiveawayRepository {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async create(data: NewGiveawayData): Promise<GiveawayData> {
        const row = await this.prisma.giveaway.create({ data });
        return { ...toSummary(row), entries: [] };
    }

    public async getById(id: number, guildId: string | null = null): Promise<GiveawayData | null> {
        const row = guildId
            ? await this.prisma.giveaway.findFirst({ where: { id, guildId }, include: { entries: true } })
            : await this.prisma.giveaway.findUnique({ where: { id }, include: { entries: true } });
        if (!row) return null;
        return { ...toSummary(row), entries: row.entries.map((entry) => entry.userId) };
    }

    public async getActive(guildId: string): Promise<GiveawaySummary[]> {
        const rows = await this.prisma.giveaway.findMany({
            where: { guildId, ended: false },
            orderBy: { endsAt: 'asc' },
        });
        return rows.map(toSummary);
    }

    public async getRecentEnded(guildId: string, limit = 10): Promise<GiveawaySummary[]> {
        const rows = await this.prisma.giveaway.findMany({
            where: { guildId, ended: true },
            orderBy: { endedAt: 'desc' },
            take: limit,
        });
        return rows.map(toSummary);
    }

    public async getExpired(limit = 25, guildIds?: string[]): Promise<GiveawaySummary[]> {
        const rows = await this.prisma.giveaway.findMany({
            where: {
                ended: false,
                endsAt: { lte: new Date() },
                ...(guildIds ? { guildId: { in: guildIds } } : {}),
            },
            orderBy: { endsAt: 'asc' },
            take: limit,
        });
        return rows.map(toSummary);
    }

    public async addEntry(giveawayId: number, userId: string): Promise<boolean> {
        try {
            await this.prisma.giveawayEntry.create({ data: { giveawayId, userId } });
            return true;
        } catch (error) {
            if ((error as { code?: string }).code === 'P2002') return false;
            throw error;
        }
    }

    public async countEntries(giveawayId: number): Promise<number> {
        return this.prisma.giveawayEntry.count({ where: { giveawayId } });
    }

    public async finish(id: number, winnerIds: string[]): Promise<void> {
        await this.prisma.giveaway.update({
            where: { id },
            data: { ended: true, endedAt: new Date(), winners: winnerIds },
        });
    }

    public async setWinners(id: number, winnerIds: string[]): Promise<void> {
        await this.prisma.giveaway.update({ where: { id }, data: { winners: winnerIds } });
    }

    public async setMessageId(id: number, messageId: string): Promise<void> {
        await this.prisma.giveaway.update({ where: { id }, data: { messageId } });
    }
}
