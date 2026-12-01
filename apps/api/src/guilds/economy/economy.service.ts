import { Inject, Injectable } from '@nestjs/common';
import type { EconomySettingsStore } from '@split/core';
import { economyReadSchema } from '@split/contracts';
import type { EconomyRead, EconomyWrite, ShopItemInput } from '@split/contracts';
import { ValidationException } from '../../common/http/api-exceptions.js';
import { stripUndefined } from '../strip-undefined.js';
import type { ModuleHandler } from '../module-registry.js';

export const ECONOMY_STORE = Symbol('ECONOMY_STORE');

@Injectable()
export class EconomyService implements ModuleHandler {
    private readonly store: EconomySettingsStore;

    public constructor(@Inject(ECONOMY_STORE) store: EconomySettingsStore) {
        this.store = store;
    }

    public async read(guildId: string): Promise<EconomyRead> {
        const settings = await this.store.getSettings(guildId);
        const items = await this.store.listItems(guildId);
        return economyReadSchema.parse({ ...settings, items });
    }

    public async write(guildId: string, input: EconomyWrite): Promise<EconomyRead> {
        const { items, ...rest } = input;
        const patch = stripUndefined(rest);
        if (patch.workMin !== undefined || patch.workMax !== undefined) {
            const current = await this.store.getSettings(guildId);
            const lo = patch.workMin ?? current.workMin;
            const hi = patch.workMax ?? current.workMax;
            if (lo > hi) {
                throw new ValidationException(
                    [{ path: 'workMin', message: 'El pago mínimo no puede superar al máximo' }],
                    'El pago mínimo no puede superar al máximo',
                );
            }
        }
        if (Object.keys(patch).length > 0) await this.store.updateSettings(guildId, patch);
        if (items !== undefined) await this.syncItems(guildId, items);
        return this.read(guildId);
    }

    private async syncItems(guildId: string, items: ShopItemInput[]): Promise<void> {
        const current = await this.store.listItems(guildId);
        const seenIds = new Set<number>();
        for (const item of items) {
            const clean = {
                name: item.name,
                description: item.description,
                price: item.price,
                roleId: item.roleId,
                stock: item.stock,
                available: item.available,
            };
            if (item.id !== undefined) {
                if (!current.some((existing) => existing.id === item.id)) {
                    const message = `El item #${item.id} no existe en este servidor`;
                    throw new ValidationException([{ path: 'items', message }], message);
                }
                seenIds.add(item.id);
                await this.store.updateItem(guildId, item.id, clean);
            } else {
                const created = await this.store.createItem(guildId, clean);
                seenIds.add(created.id);
            }
        }
        for (const existing of current) {
            if (!seenIds.has(existing.id)) await this.store.deleteItem(guildId, existing.id);
        }
    }
}
