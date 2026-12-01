import type { TicketData, TicketRepository } from '../domain/ports.js';

export class TicketFinder {
    private readonly tickets: TicketRepository;

    public constructor(tickets: TicketRepository) {
        this.tickets = tickets;
    }

    public getOpenTickets(guildId: string): Promise<TicketData[]> {
        return this.tickets.getOpenTickets(guildId);
    }
}
