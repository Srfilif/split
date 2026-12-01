import { Inject, Injectable } from '@nestjs/common';
import type { TicketSettingsStore } from '@split/core';
import { ticketsReadSchema } from '@split/contracts';
import type { TicketsRead, TicketsWrite } from '@split/contracts';
import type { ModuleHandler } from '../module-registry.js';

export const TICKETS_STORE = Symbol('TICKETS_STORE');

@Injectable()
export class TicketsService implements ModuleHandler {
    private readonly store: TicketSettingsStore;

    public constructor(@Inject(TICKETS_STORE) store: TicketSettingsStore) {
        this.store = store;
    }

    public async read(guildId: string): Promise<TicketsRead> {
        const settings = await this.store.getSettings(guildId);
        const openTickets = await this.store.countOpen(guildId);
        return ticketsReadSchema.parse({ ...settings, openTickets });
    }

    public async write(guildId: string, input: TicketsWrite): Promise<TicketsRead> {
        await this.store.updateSettings(guildId, input);
        return this.read(guildId);
    }
}
