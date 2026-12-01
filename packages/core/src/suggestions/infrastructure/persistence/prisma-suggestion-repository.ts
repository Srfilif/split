import type { PrismaClient, Suggestion as SuggestionRow } from '@prisma/client';
import type { NewSuggestionData, SuggestionData, SuggestionRepository, VoteCounts } from '../../domain/ports.js';

function toData(row: SuggestionRow): SuggestionData {
    return {
        id: row.id,
        guildId: row.guildId,
        settingsId: row.settingsId,
        number: row.number,
        userId: row.userId,
        content: row.content,
        status: row.status,
        messageId: row.messageId,
        reviewedBy: row.reviewedBy,
        reviewNote: row.reviewNote,
        reviewedAt: row.reviewedAt,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    };
}

export class PrismaSuggestionRepository implements SuggestionRepository {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async nextNumber(guildId: string): Promise<number> {
        const last = await this.prisma.suggestion.findFirst({
            where: { guildId },
            orderBy: { number: 'desc' },
            select: { number: true },
        });
        return (last?.number ?? 0) + 1;
    }

    public async createSuggestion(data: NewSuggestionData): Promise<SuggestionData> {
        const settings = await this.prisma.suggestionSettings.upsert({
            where: { guildId: data.guildId },
            update: {},
            create: { guildId: data.guildId },
        });
        const row = await this.prisma.suggestion.create({
            data: {
                guildId: data.guildId,
                settingsId: settings.id,
                number: data.number,
                userId: data.userId,
                content: data.content,
                status: 'PENDING',
            },
        });
        return toData(row);
    }

    public async getById(id: number): Promise<SuggestionData | null> {
        const row = await this.prisma.suggestion.findUnique({ where: { id } });
        return row ? toData(row) : null;
    }

    public async setMessageId(id: number, messageId: string): Promise<void> {
        await this.prisma.suggestion.update({ where: { id }, data: { messageId } });
    }

    public async review(
        id: number,
        status: 'APPROVED' | 'REJECTED',
        reviewedBy: string,
        reviewNote: string | null,
    ): Promise<SuggestionData> {
        const row = await this.prisma.suggestion.update({
            where: { id },
            data: { status, reviewedBy, reviewNote, reviewedAt: new Date() },
        });
        return toData(row);
    }

    public async upsertVote(
        suggestionId: number,
        userId: string,
        up: boolean,
    ): Promise<{ changed: boolean; flipped: boolean }> {
        const existing = await this.prisma.suggestionVote.findUnique({
            where: { suggestionId_userId: { suggestionId, userId } },
        });
        if (existing && existing.direction === up) return { changed: false, flipped: false };
        if (existing) {
            await this.prisma.suggestionVote.update({ where: { id: existing.id }, data: { direction: up } });
            return { changed: true, flipped: true };
        }
        await this.prisma.suggestionVote.create({ data: { suggestionId, userId, direction: up } });
        return { changed: true, flipped: false };
    }

    public async countVotes(suggestionId: number): Promise<VoteCounts> {
        const rows = await this.prisma.suggestionVote.groupBy({
            by: ['direction'],
            where: { suggestionId },
            _count: { direction: true },
        });
        const result = { up: 0, down: 0 };
        for (const row of rows) {
            if (row.direction) result.up = row._count.direction;
            else result.down = row._count.direction;
        }
        return result;
    }

    public async listByStatus(guildId: string, status: string, limit: number): Promise<SuggestionData[]> {
        const rows = await this.prisma.suggestion.findMany({
            where: { guildId, status: status as 'PENDING' },
            orderBy: { number: 'desc' },
            take: limit,
        });
        return rows.map(toData);
    }
}
