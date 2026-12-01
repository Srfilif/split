import { Inject, Injectable } from '@nestjs/common';
import type { WelcomeSettingsStore } from '@split/core';
import { goodbyeReadSchema, welcomeReadSchema } from '@split/contracts';
import type { GoodbyeRead, GoodbyeWrite, WelcomeRead, WelcomeWrite } from '@split/contracts';
import type { ModuleHandler } from '../module-registry.js';

export const WELCOME_STORE = Symbol('WELCOME_STORE');

@Injectable()
export class WelcomeService implements ModuleHandler {
    private readonly store: WelcomeSettingsStore;

    public constructor(@Inject(WELCOME_STORE) store: WelcomeSettingsStore) {
        this.store = store;
    }

    public async read(guildId: string): Promise<WelcomeRead> {
        return welcomeReadSchema.parse(await this.store.getWelcome(guildId));
    }

    public async write(guildId: string, input: WelcomeWrite): Promise<WelcomeRead> {
        await this.store.updateWelcome(guildId, input);
        return this.read(guildId);
    }
}

@Injectable()
export class GoodbyeService implements ModuleHandler {
    private readonly store: WelcomeSettingsStore;

    public constructor(@Inject(WELCOME_STORE) store: WelcomeSettingsStore) {
        this.store = store;
    }

    public async read(guildId: string): Promise<GoodbyeRead> {
        return goodbyeReadSchema.parse(await this.store.getLeave(guildId));
    }

    public async write(guildId: string, input: GoodbyeWrite): Promise<GoodbyeRead> {
        await this.store.updateLeave(guildId, input);
        return this.read(guildId);
    }
}
