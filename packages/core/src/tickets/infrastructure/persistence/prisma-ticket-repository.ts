import type { PrismaClient, Ticket as TicketRow } from '@prisma/client';
import type { NewTicketData, TicketData, TicketRepository } from '../../domain/ports.js';

function toData(row: TicketRow): TicketData {
    return {
        id: row.id,
        guildId: row.guildId,
        settingsId: row.settingsId,
        ticketNumber: row.ticketNumber,
        channelId: row.channelId,
        userId: row.userId,
        reason: row.reason,
        status: row.status,
        claimedBy: row.claimedBy,
        claimedAt: row.claimedAt,
        closedBy: row.closedBy,
        closeReason: row.closeReason,
        closedAt: row.closedAt,
        createdAt: row.createdAt,
        panelId: row.panelId,
        answers: (row.answers ?? null) as TicketData['answers'],
    };
}

export class PrismaTicketRepository implements TicketRepository {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async nextTicketNumber(guildId: string): Promise<number> {
        const settings = await this.prisma.ticketSettings.update({
            where: { guildId },
            data: { ticketCounter: { increment: 1 } },
        });
        return settings.ticketCounter;
    }

    public async createTicket(data: NewTicketData): Promise<TicketData> {
        const settings = await this.prisma.ticketSettings.upsert({
            where: { guildId: data.guildId },
            update: {},
            create: { guildId: data.guildId },
        });
        const row = await this.prisma.ticket.create({
            data: {
                guildId: data.guildId,
                settingsId: settings.id,
                ticketNumber: data.ticketNumber,
                channelId: data.channelId,
                userId: data.userId,
                reason: data.reason,
                panelId: data.panelId ?? null,
                ...(data.answers ? { answers: data.answers } : {}),
                status: 'OPEN',
            },
        });
        return toData(row);
    }

    public async getOpenTicketByUser(guildId: string, userId: string): Promise<TicketData | null> {
        const row = await this.prisma.ticket.findFirst({
            where: { guildId, userId, status: { not: 'CLOSED' } },
        });
        return row ? toData(row) : null;
    }

    public countOpenByUserAndPanel(guildId: string, userId: string, panelId: number): Promise<number> {
        return this.prisma.ticket.count({ where: { guildId, userId, panelId, status: { not: 'CLOSED' } } });
    }

    public async listOpenByUser(guildId: string, userId: string): Promise<TicketData[]> {
        const rows = await this.prisma.ticket.findMany({ where: { guildId, userId, status: { not: 'CLOSED' } } });
        return rows.map(toData);
    }

    public async reopenTicket(channelId: string): Promise<TicketData> {
        const row = await this.prisma.ticket.update({
            where: { channelId },
            data: { status: 'OPEN', closedAt: null, closedBy: null, closeReason: null },
        });
        return toData(row);
    }

    public async getTicketByChannel(channelId: string): Promise<TicketData | null> {
        const row = await this.prisma.ticket.findUnique({ where: { channelId } });
        return row ? toData(row) : null;
    }

    public async getOpenTickets(guildId: string): Promise<TicketData[]> {
        const rows = await this.prisma.ticket.findMany({
            where: { guildId, status: { not: 'CLOSED' } },
            orderBy: { createdAt: 'asc' },
        });
        return rows.map(toData);
    }

    public async claimTicket(channelId: string, staffId: string): Promise<TicketData> {
        const row = await this.prisma.ticket.update({
            where: { channelId },
            data: { claimedBy: staffId, claimedAt: new Date(), status: 'CLAIMED' },
        });
        return toData(row);
    }

    public async closeTicket(channelId: string, closedBy: string, closeReason: string): Promise<TicketData> {
        const row = await this.prisma.ticket.update({
            where: { channelId },
            data: {
                closedBy,
                closeReason,
                closedAt: new Date(),
                status: 'CLOSED',
            },
        });
        return toData(row);
    }
}
