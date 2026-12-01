import { Inject, Injectable } from '@nestjs/common';
import type { SuggestionSettingsStore } from '@split/core';
import { suggestionsReadSchema } from '@split/contracts';
import type { SuggestionsRead, SuggestionsWrite } from '@split/contracts';
import type { ModuleHandler } from '../module-registry.js';

export const SUGGESTIONS_STORE = Symbol('SUGGESTIONS_STORE');

@Injectable()
export class SuggestionsService implements ModuleHandler {
    private readonly store: SuggestionSettingsStore;

    public constructor(@Inject(SUGGESTIONS_STORE) store: SuggestionSettingsStore) {
        this.store = store;
    }

    public async read(guildId: string): Promise<SuggestionsRead> {
        const settings = await this.store.getSettings(guildId);
        const counts = await this.store.countByStatus(guildId);
        return suggestionsReadSchema.parse({ ...settings, counts });
    }

    public async write(guildId: string, input: SuggestionsWrite): Promise<SuggestionsRead> {
        await this.store.updateSettings(guildId, input);
        return this.read(guildId);
    }
}
