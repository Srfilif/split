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
import { PrismaTicketPanelStore } from './infrastructure/persistence/prisma-ticket-panel-store.js';
import { PrismaTicketRepository } from './infrastructure/persistence/prisma-ticket-repository.js';

export interface TicketsModuleDeps {
    prisma: PrismaClient;
}

export function createTicketsModule(deps: TicketsModuleDeps) {
    const tickets = new PrismaTicketRepository(deps.prisma);
    const settings = new PrismaTicketSettingsStore(deps.prisma);
    const panels = new PrismaTicketPanelStore(deps.prisma);

    return {
        prepareTicket: new PrepareTicketUseCase(settings, tickets),
        createRecord: new CreateTicketRecordUseCase(tickets),
        claim: new ClaimTicketUseCase(tickets),
        close: new CloseTicketUseCase(tickets, settings),
        finder: new TicketFinder(tickets),
        tickets,
        settings,
        panels,
    };
}

export type TicketsModule = ReturnType<typeof createTicketsModule>;
