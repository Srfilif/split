import type { Prisma, PrismaClient, TicketPanel as PanelRow } from '@prisma/client';

/** Configuración del panel como JSON opaco: la validan la API y el bot con @split/contracts. */
export type PanelConfigData = Record<string, unknown>;

export interface TicketPanelData {
    id: number;
    guildId: string;
    name: string;
    channelId: string;
    messageId: string | null;
    publishedAt: Date | null;
    publishRequestedAt: Date | null;
    publishError: string | null;
    config: PanelConfigData;
    openTickets: number;
}

function toData(row: PanelRow, openTickets = 0): TicketPanelData {
    return {
        id: row.id,
        guildId: row.guildId,
        name: row.name,
        channelId: row.channelId,
        messageId: row.messageId,
        publishedAt: row.publishedAt,
        publishRequestedAt: row.publishRequestedAt,
        publishError: row.publishError,
        config: (row.config ?? {}) as PanelConfigData,
        openTickets,
    };
}

export class PrismaTicketPanelStore {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async list(guildId: string): Promise<TicketPanelData[]> {
        const [rows, open] = await Promise.all([
            this.prisma.ticketPanel.findMany({ where: { guildId }, orderBy: { id: 'asc' } }),
            this.prisma.ticket.groupBy({
                by: ['panelId'],
                where: { guildId, status: { not: 'CLOSED' }, panelId: { not: null } },
                _count: { _all: true },
            }),
        ]);
        const counts = new Map(open.map((row) => [row.panelId, row._count._all]));
        return rows.map((row) => toData(row, counts.get(row.id) ?? 0));
    }

    public async get(guildId: string, id: number): Promise<TicketPanelData | null> {
        const row = await this.prisma.ticketPanel.findFirst({ where: { id, guildId } });
        return row ? toData(row) : null;
    }

    /** Lectura sin servidor (los botones llevan solo el id del panel). */
    public async getById(id: number): Promise<TicketPanelData | null> {
        const row = await this.prisma.ticketPanel.findUnique({ where: { id } });
        return row ? toData(row) : null;
    }

    public count(guildId: string): Promise<number> {
        return this.prisma.ticketPanel.count({ where: { guildId } });
    }

    public async create(
        guildId: string,
        name: string,
        channelId: string,
        config: PanelConfigData,
    ): Promise<TicketPanelData> {
        const row = await this.prisma.ticketPanel.create({
            data: { guildId, name, channelId, config: config as Prisma.InputJsonValue },
        });
        return toData(row);
    }

    public async update(
        guildId: string,
        id: number,
        data: { name: string; channelId: string; config: PanelConfigData },
    ): Promise<TicketPanelData | null> {
        const result = await this.prisma.ticketPanel.updateMany({
            where: { id, guildId },
            data: { name: data.name, channelId: data.channelId, config: data.config as Prisma.InputJsonValue },
        });
        return result.count === 0 ? null : this.get(guildId, id);
    }

    public async remove(guildId: string, id: number): Promise<boolean> {
        const result = await this.prisma.ticketPanel.deleteMany({ where: { id, guildId } });
        return result.count > 0;
    }

    /** El dashboard pide (re)publicar el panel; el bot lo recoge en su siguiente barrido. */
    public async requestPublish(guildId: string, id: number): Promise<boolean> {
        const result = await this.prisma.ticketPanel.updateMany({
            where: { id, guildId },
            data: { publishRequestedAt: new Date(), publishError: null },
        });
        return result.count > 0;
    }

    public async listPendingPublish(): Promise<TicketPanelData[]> {
        const rows = await this.prisma.ticketPanel.findMany({
            where: { publishRequestedAt: { not: null } },
            orderBy: { publishRequestedAt: 'asc' },
            take: 20,
        });
        return rows.map((row) => toData(row));
    }

    public async markPublished(id: number, messageId: string): Promise<void> {
        await this.prisma.ticketPanel.update({
            where: { id },
            data: { messageId, publishedAt: new Date(), publishRequestedAt: null, publishError: null },
        });
    }

    public async markPublishError(id: number, error: string): Promise<void> {
        await this.prisma.ticketPanel.update({
            where: { id },
            data: { publishRequestedAt: null, publishError: error.slice(0, 300) },
        });
    }
}
