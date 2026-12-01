import { Inject, Injectable } from '@nestjs/common';
import type { LoggerSettingsStore } from '@split/core';
import { loggerReadSchema } from '@split/contracts';
import type { LoggerConfigInput, LoggerRead, LoggerWrite } from '@split/contracts';
import { stripUndefined } from '../strip-undefined.js';
import type { ModuleHandler } from '../module-registry.js';

export const LOGGER_STORE = Symbol('LOGGER_STORE');

@Injectable()
export class LoggerSettingsService implements ModuleHandler {
    private readonly store: LoggerSettingsStore;

    public constructor(@Inject(LOGGER_STORE) store: LoggerSettingsStore) {
        this.store = store;
    }

    public async read(guildId: string): Promise<LoggerRead> {
        return loggerReadSchema.parse(await this.store.getSettings(guildId));
    }

    public async write(guildId: string, input: LoggerWrite): Promise<LoggerRead> {
        if (input.enabled !== undefined) await this.store.setEnabled(guildId, input.enabled);
        const globals = stripUndefined({
            ignoreBots: input.ignoreBots,
            ignoredChannels: input.ignoredChannels,
            ignoredRoles: input.ignoredRoles,
        });
        if (Object.keys(globals).length > 0) await this.store.updateOptions(guildId, globals);
        if (input.configs !== undefined) await this.syncConfigs(guildId, input.configs);
        return this.read(guildId);
    }

    private async syncConfigs(guildId: string, configs: LoggerConfigInput[]): Promise<void> {
        const wanted = new Map<string, LoggerConfigInput>(configs.map((config) => [config.event, config]));
        const current = await this.store.listConfigs(guildId);
        for (const config of current) {
            if (!wanted.has(config.event)) await this.store.deleteConfig(guildId, config.event);
        }
        for (const [event, data] of wanted) {
            await this.store.upsertConfig(guildId, event, { channelId: data.channelId, enabled: data.enabled });
        }
    }
}
