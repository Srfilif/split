import { Inject, Injectable } from '@nestjs/common';
import type { AutomodSettingsStore } from '@split/core';
import { automodReadSchema } from '@split/contracts';
import type { AutomodRead, AutomodWrite } from '@split/contracts';
import type { ModuleHandler } from '../module-registry.js';

export const AUTOMOD_STORE = Symbol('AUTOMOD_STORE');

@Injectable()
export class AutomodService implements ModuleHandler {
    private readonly store: AutomodSettingsStore;

    public constructor(@Inject(AUTOMOD_STORE) store: AutomodSettingsStore) {
        this.store = store;
    }

    public async read(guildId: string): Promise<AutomodRead> {
        return automodReadSchema.parse(await this.store.get(guildId));
    }

    public async write(guildId: string, input: AutomodWrite): Promise<AutomodRead> {
        await this.store.update(guildId, input);
        return this.read(guildId);
    }
}
