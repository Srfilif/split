/**
 * Puertos del contexto de tickets.
 */

export interface TicketData {
    id: number;
    guildId: string;
    settingsId: number;
    ticketNumber: number;
    channelId: string;
    userId: string;
    reason: string | null;
    status: string;
    claimedBy: string | null;
    claimedAt: Date | null;
    closedBy: string | null;
    closeReason: string | null;
    closedAt: Date | null;
    createdAt: Date;
    panelId: number | null;
    answers: Array<{ label: string; value: string }> | null;
}

export interface NewTicketData {
    guildId: string;
    ticketNumber: number;
    channelId: string;
    userId: string;
    reason: string;
    panelId?: number | null;
    answers?: Array<{ label: string; value: string }> | null;
}

export interface TicketRepository {
    nextTicketNumber(guildId: string): Promise<number>;
    createTicket(data: NewTicketData): Promise<TicketData>;
    getOpenTicketByUser(guildId: string, userId: string): Promise<TicketData | null>;
    /** Tickets sin cerrar de un miembro en un panel. */
    countOpenByUserAndPanel(guildId: string, userId: string, panelId: number): Promise<number>;
    /** Tickets sin cerrar de un miembro en todo el servidor (cierre al salir). */
    listOpenByUser(guildId: string, userId: string): Promise<TicketData[]>;
    reopenTicket(channelId: string): Promise<TicketData>;
    getTicketByChannel(channelId: string): Promise<TicketData | null>;
    getOpenTickets(guildId: string): Promise<TicketData[]>;
    claimTicket(channelId: string, staffId: string): Promise<TicketData>;
    closeTicket(channelId: string, closedBy: string, closeReason: string): Promise<TicketData>;
}
