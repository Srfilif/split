import { Inject, Injectable } from '@nestjs/common';
import type { LevelsSettingsStore } from '@split/core';
import { levelsReadSchema } from '@split/contracts';
import type { LevelsRead, LevelsWrite } from '@split/contracts';
import { stripUndefined } from '../strip-undefined.js';
import type { ModuleHandler } from '../module-registry.js';

export const LEVELS_STORE = Symbol('LEVELS_STORE');

@Injectable()
export class LevelsService implements ModuleHandler {
    private readonly store: LevelsSettingsStore;

    public constructor(@Inject(LEVELS_STORE) store: LevelsSettingsStore) {
        this.store = store;
    }

    public async read(guildId: string): Promise<LevelsRead> {
        const settings = await this.store.getSettings(guildId);
        const rewards = await this.store.listRewards(guildId);
        return levelsReadSchema.parse({ ...settings, rewards });
    }

    public async write(guildId: string, input: LevelsWrite): Promise<LevelsRead> {
        const { rewards, ...rest } = input;
        const patch = stripUndefined(rest);
        if (Object.keys(patch).length > 0) await this.store.updateSettings(guildId, patch);
        if (rewards !== undefined) {
            const wanted = new Map(rewards.map((reward) => [reward.level, reward.roleId]));
            const current = await this.store.listRewards(guildId);
            for (const reward of current) {
                if (!wanted.has(reward.level)) await this.store.deleteReward(guildId, reward.level);
            }
            for (const [level, roleId] of wanted) await this.store.upsertReward(guildId, level, roleId);
        }
        return this.read(guildId);
    }
}
