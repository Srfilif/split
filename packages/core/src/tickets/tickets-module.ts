/**
 * Raíz de composición del contexto de tickets.
 */
import type { PrismaClient } from '@prisma/client';
import { PrismaTicketSettingsStore } from '../settings/tickets.store.js';
import {
    ClaimTicketUseCase,
    CloseTicketUseCase,
    CreateTicketRecordUseCase,
    PrepareTicketUseCase,
} from './application/ticket-commands.js';
import { TicketFinder } from './application/ticket-queries.js';
import { PrismaTicketRepository } from './infrastructure/persistence/prisma-ticket-repository.js';

export interface TicketsModuleDeps {
    prisma: PrismaClient;
}

export function createTicketsModule(deps: TicketsModuleDeps) {
    const tickets = new PrismaTicketRepository(deps.prisma);
    const settings = new PrismaTicketSettingsStore(deps.prisma);

    return {
        prepareTicket: new PrepareTicketUseCase(settings, tickets),
        createRecord: new CreateTicketRecordUseCase(tickets),
        claim: new ClaimTicketUseCase(tickets),
        close: new CloseTicketUseCase(tickets, settings),
        finder: new TicketFinder(tickets),
        tickets,
        settings,
    };
}

export type TicketsModule = ReturnType<typeof createTicketsModule>;
