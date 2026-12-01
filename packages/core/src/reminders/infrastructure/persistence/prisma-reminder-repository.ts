import type { PrismaClient, Reminder } from '@prisma/client';
import type { NewReminder, ReminderData, ReminderRepository } from '../../domain/ports.js';

function toData(row: Reminder): ReminderData {
    return {
        id: row.id,
        userId: row.userId,
        guildId: row.guildId,
        channelId: row.channelId,
        message: row.message,
        dueAt: row.dueAt,
    };
}

export class PrismaReminderRepository implements ReminderRepository {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async create(data: NewReminder): Promise<ReminderData> {
        return toData(await this.prisma.reminder.create({ data }));
    }

    public countPending(userId: string): Promise<number> {
        return this.prisma.reminder.count({ where: { userId, delivered: false } });
    }

    public async listPending(userId: string): Promise<ReminderData[]> {
        const rows = await this.prisma.reminder.findMany({
            where: { userId, delivered: false },
            orderBy: { dueAt: 'asc' },
        });
        return rows.map(toData);
    }

    public async cancel(userId: string, reminderId: number): Promise<boolean> {
        const { count } = await this.prisma.reminder.deleteMany({
            where: { id: reminderId, userId, delivered: false },
        });
        return count > 0;
    }

    public async claimDue(now: Date, limit: number): Promise<ReminderData[]> {
        const due = await this.prisma.reminder.findMany({
            where: { delivered: false, dueAt: { lte: now } },
            orderBy: { dueAt: 'asc' },
            take: limit,
        });
        const claimed: ReminderData[] = [];
        for (const row of due) {
            // Solo un proceso gana el updateMany (delivered pasa de false a true una vez).
            const { count } = await this.prisma.reminder.updateMany({
                where: { id: row.id, delivered: false },
                data: { delivered: true },
            });
            if (count === 1) claimed.push(toData(row));
        }
        return claimed;
    }
}
