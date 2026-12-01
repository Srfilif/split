/**
 * Acceso a datos de tickets (réplica tipada de ticketRepository settings/count).
 */
import type { PrismaClient } from '@prisma/client';

export interface TicketSettingsData {
    enabled: boolean;
    panelChannelId: string | null;
    categoryId: string | null;
    transcriptChannelId: string | null;
    supportRoleId: string | null;
    panelTitle: string;
    panelDescription: string;
    buttonText: string;
}

export interface TicketSettingsPatch {
    enabled?: boolean;
    panelChannelId?: string | null;
    categoryId?: string | null;
    transcriptChannelId?: string | null;
    supportRoleId?: string | null;
    panelTitle?: string;
    panelDescription?: string;
    buttonText?: string;
}

export interface TicketSettingsStore {
    getSettings(guildId: string): Promise<TicketSettingsData>;
    updateSettings(guildId: string, patch: TicketSettingsPatch): Promise<void>;
    countOpen(guildId: string): Promise<number>;
}

export class PrismaTicketSettingsStore implements TicketSettingsStore {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async getSettings(guildId: string): Promise<TicketSettingsData> {
        const s = await this.prisma.ticketSettings.upsert({
            where: { guildId },
            update: {},
            create: { guildId },
        });
        return {
            enabled: s.enabled,
            panelChannelId: s.panelChannelId ?? null,
            categoryId: s.categoryId ?? null,
            transcriptChannelId: s.transcriptChannelId ?? null,
            supportRoleId: s.supportRoleId ?? null,
            panelTitle: s.panelTitle,
            panelDescription: s.panelDescription,
            buttonText: s.buttonText,
        };
    }

    public async updateSettings(guildId: string, patch: TicketSettingsPatch): Promise<void> {
        await this.prisma.ticketSettings.upsert({
            where: { guildId },
            update: { ...patch, updatedAt: new Date() },
            create: { guildId, ...patch },
        });
    }

    public async countOpen(guildId: string): Promise<number> {
        return this.prisma.ticket.count({
            where: { guildId, status: { not: 'CLOSED' } },
        });
    }
}
