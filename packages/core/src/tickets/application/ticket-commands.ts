/**
 * Casos de uso de tickets. Devuelven uniones honestas; el I/O de
 * Discord (canales, embeds, adjuntos) queda en la fachada.
 */
import type { UseCase } from '../../shared/application/use-case.js';
import type { TicketSettingsData, TicketSettingsStore } from '../../settings/tickets.store.js';
import { buildChannelName } from '../domain/ticket-rules.js';
import type { TicketData, TicketRepository } from '../domain/ports.js';

export interface PrepareTicketInput {
    guildId: string;
    userId: string;
    username: string;
    reasonRaw: string | null;
}

export type PrepareTicketResult =
    | { ready: true; ticketNumber: number; channelName: string; reason: string; settings: TicketSettingsData }
    | { ready: false; error: 'DISABLED' }
    | { ready: false; error: 'ALREADY_OPEN'; channelId: string };

export class PrepareTicketUseCase implements UseCase<PrepareTicketInput, PrepareTicketResult> {
    private readonly settings: TicketSettingsStore;
    private readonly tickets: TicketRepository;

    public constructor(settings: TicketSettingsStore, tickets: TicketRepository) {
        this.settings = settings;
        this.tickets = tickets;
    }

    public async execute(input: PrepareTicketInput): Promise<PrepareTicketResult> {
        const settings = await this.settings.getSettings(input.guildId);
        if (!settings.enabled) return { ready: false, error: 'DISABLED' };
        const existing = await this.tickets.getOpenTicketByUser(input.guildId, input.userId);
        if (existing) return { ready: false, error: 'ALREADY_OPEN', channelId: existing.channelId };
        const ticketNumber = await this.tickets.nextTicketNumber(input.guildId);
        const reason = input.reasonRaw?.trim() || 'Sin motivo especificado';
        return {
            ready: true,
            ticketNumber,
            channelName: buildChannelName(ticketNumber, input.username),
            reason,
            settings,
        };
    }
}

export class CreateTicketRecordUseCase implements UseCase<NewTicketInput, TicketData> {
    private readonly tickets: TicketRepository;

    public constructor(tickets: TicketRepository) {
        this.tickets = tickets;
    }

    public async execute(input: NewTicketInput): Promise<TicketData> {
        return this.tickets.createTicket(input);
    }
}

export interface NewTicketInput {
    guildId: string;
    ticketNumber: number;
    channelId: string;
    userId: string;
    reason: string;
    panelId?: number | null;
    answers?: Array<{ label: string; value: string }> | null;
}

export type ClaimTicketResult =
    { claimed: true; ticket: TicketData } | { claimed: false; error: 'CLOSED' | 'NOT_STAFF' | 'ALREADY_CLAIMED' };

export class ClaimTicketUseCase implements UseCase<
    { channelId: string; userId: string; isStaff: boolean },
    ClaimTicketResult
> {
    private readonly tickets: TicketRepository;

    public constructor(tickets: TicketRepository) {
        this.tickets = tickets;
    }

    public async execute(input: { channelId: string; userId: string; isStaff: boolean }): Promise<ClaimTicketResult> {
        const ticket = await this.tickets.getTicketByChannel(input.channelId);
        if (!ticket || ticket.status === 'CLOSED') return { claimed: false, error: 'CLOSED' };
        if (!input.isStaff) return { claimed: false, error: 'NOT_STAFF' };
        if (ticket.claimedBy === input.userId) return { claimed: false, error: 'ALREADY_CLAIMED' };
        const updated = await this.tickets.claimTicket(input.channelId, input.userId);
        return { claimed: true, ticket: updated };
    }
}

export type CloseTicketResult =
    | { closed: true; ticket: TicketData; settings: TicketSettingsData }
    | { closed: false; error: 'CLOSED' | 'FORBIDDEN' };

export class CloseTicketUseCase implements UseCase<
    { channelId: string; closerUserId: string; reason: string; isStaff: boolean },
    CloseTicketResult
> {
    private readonly tickets: TicketRepository;
    private readonly settings: TicketSettingsStore;

    public constructor(tickets: TicketRepository, settings: TicketSettingsStore) {
        this.tickets = tickets;
        this.settings = settings;
    }

    public async execute(input: {
        channelId: string;
        closerUserId: string;
        reason: string;
        isStaff: boolean;
    }): Promise<CloseTicketResult> {
        const ticket = await this.tickets.getTicketByChannel(input.channelId);
        if (!ticket || ticket.status === 'CLOSED') return { closed: false, error: 'CLOSED' };
        if (!input.isStaff && ticket.userId !== input.closerUserId) return { closed: false, error: 'FORBIDDEN' };
        const updated = await this.tickets.closeTicket(input.channelId, input.closerUserId, input.reason);
        const settings = await this.settings.getSettings(updated.guildId);
        return { closed: true, ticket: updated, settings };
    }
}
