import type { Poll, PrismaClient } from '@prisma/client';
import type { NewPoll, PollData, PollRepository } from '../../domain/ports.js';

function toData(row: Poll): PollData {
    const options = Array.isArray(row.options) ? row.options.filter((o): o is string => typeof o === 'string') : [];
    return {
        id: row.id,
        guildId: row.guildId,
        channelId: row.channelId,
        messageId: row.messageId,
        question: row.question,
        options,
        closed: row.closed,
        createdBy: row.createdBy,
    };
}

export class PrismaPollRepository implements PollRepository {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async create(data: NewPoll): Promise<PollData> {
        return toData(await this.prisma.poll.create({ data }));
    }

    public async findById(guildId: string, pollId: number): Promise<PollData | null> {
        const row = await this.prisma.poll.findFirst({ where: { id: pollId, guildId } });
        return row ? toData(row) : null;
    }

    public async setMessageId(pollId: number, messageId: string): Promise<void> {
        await this.prisma.poll.update({ where: { id: pollId }, data: { messageId } });
    }

    public async upsertVote(pollId: number, userId: string, optionIndex: number): Promise<void> {
        await this.prisma.pollVote.upsert({
            where: { pollId_userId: { pollId, userId } },
            update: { optionIndex },
            create: { pollId, userId, optionIndex },
        });
    }

    public async votes(pollId: number): Promise<number[]> {
        const rows = await this.prisma.pollVote.findMany({ where: { pollId }, select: { optionIndex: true } });
        return rows.map((r) => r.optionIndex);
    }

    public async close(guildId: string, pollId: number): Promise<boolean> {
        const { count } = await this.prisma.poll.updateMany({
            where: { id: pollId, guildId, closed: false },
            data: { closed: true },
        });
        return count > 0;
    }
}
