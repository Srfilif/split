/**
 * Acceso a datos de economía (réplica tipada de economyRepository settings/shop).
 */
import { retryOnUniqueViolation } from '../shared/infrastructure/upsert-retry.js';
import type { PrismaClient } from '@prisma/client';

export interface EconomySettingsData {
    enabled: boolean;
    currencyEmoji: string;
    currencyName: string;
    startBalance: number;
    dailyBase: number;
    dailyStreakBonus: number;
    dailyMaxBonus: number;
    workMin: number;
    workMax: number;
    workCooldown: number;
}

export interface EconomySettingsPatch {
    enabled?: boolean;
    currencyEmoji?: string;
    currencyName?: string;
    startBalance?: number;
    dailyBase?: number;
    dailyStreakBonus?: number;
    dailyMaxBonus?: number;
    workMin?: number;
    workMax?: number;
    workCooldown?: number;
}

export interface ShopItemData {
    id: number;
    name: string;
    description: string | null;
    price: number;
    roleId: string | null;
    stock: number | null;
    available: boolean;
    purchases: number;
}

export interface NewShopItem {
    name: string;
    description: string | null;
    price: number;
    roleId: string | null;
    stock: number | null;
    available: boolean;
}

export interface EconomySettingsStore {
    getSettings(guildId: string): Promise<EconomySettingsData>;
    updateSettings(guildId: string, patch: EconomySettingsPatch): Promise<void>;
    listItems(guildId: string, onlyAvailable?: boolean): Promise<ShopItemData[]>;
    getItem(guildId: string, itemId: number): Promise<ShopItemData | null>;
    createItem(guildId: string, input: NewShopItem): Promise<ShopItemData>;
    updateItem(guildId: string, itemId: number, patch: Partial<NewShopItem>): Promise<void>;
    deleteItem(guildId: string, itemId: number): Promise<{ count: number }>;
}

function toItem(row: {
    id: number;
    name: string;
    description: string | null;
    price: number;
    roleId: string | null;
    stock: number | null;
    available: boolean;
    purchases: number;
}): ShopItemData {
    return {
        id: row.id,
        name: row.name,
        description: row.description,
        price: row.price,
        roleId: row.roleId,
        stock: row.stock,
        available: row.available,
        purchases: row.purchases,
    };
}

export class PrismaEconomySettingsStore implements EconomySettingsStore {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async getSettings(guildId: string): Promise<EconomySettingsData> {
        const s = await retryOnUniqueViolation(() =>
            this.prisma.economySettings.upsert({
                where: { guildId },
                update: {},
                create: { guildId },
            }),
        );
        return {
            enabled: s.enabled,
            currencyEmoji: s.currencyEmoji,
            currencyName: s.currencyName,
            startBalance: s.startBalance,
            dailyBase: s.dailyBase,
            dailyStreakBonus: s.dailyStreakBonus,
            dailyMaxBonus: s.dailyMaxBonus,
            workMin: s.workMin,
            workMax: s.workMax,
            workCooldown: s.workCooldown,
        };
    }

    public async updateSettings(guildId: string, patch: EconomySettingsPatch): Promise<void> {
        await this.getSettings(guildId);
        await this.prisma.economySettings.update({ where: { guildId }, data: { ...patch } });
    }

    public async listItems(guildId: string, onlyAvailable = false): Promise<ShopItemData[]> {
        const rows = await this.prisma.economyShopItem.findMany({
            where: { guildId, ...(onlyAvailable ? { available: true } : {}) },
            orderBy: { price: 'asc' },
        });
        return rows.map(toItem);
    }

    public async getItem(guildId: string, itemId: number): Promise<ShopItemData | null> {
        const row = await this.prisma.economyShopItem.findFirst({ where: { id: itemId, guildId } });
        return row ? toItem(row) : null;
    }

    public async createItem(guildId: string, input: NewShopItem): Promise<ShopItemData> {
        const settings = await retryOnUniqueViolation(() =>
            this.prisma.economySettings.upsert({
                where: { guildId },
                update: {},
                create: { guildId },
            }),
        );
        const row = await this.prisma.economyShopItem.create({
            data: { guildId, settingsId: settings.id, ...input },
        });
        return toItem(row);
    }

    public async updateItem(guildId: string, itemId: number, patch: Partial<NewShopItem>): Promise<void> {
        await this.prisma.economyShopItem.updateMany({ where: { id: itemId, guildId }, data: { ...patch } });
    }

    public async deleteItem(guildId: string, itemId: number): Promise<{ count: number }> {
        return this.prisma.economyShopItem.deleteMany({ where: { id: itemId, guildId } });
    }
}
