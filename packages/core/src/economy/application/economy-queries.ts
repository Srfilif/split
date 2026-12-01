/**
 * Lecturas de economía.
 */
import { asGuildId, asUserId } from '../../shared/domain/types.js';
import type { EconomySettingsData, EconomySettingsStore } from '../../settings/economy.store.js';
import type { EconomyUserRepository } from '../domain/ports.js';
import { userToLegacyDto } from './dtos.js';
import type { LegacyEconomyUserDto } from './dtos.js';

export interface BalanceData {
    settings: EconomySettingsData;
    user: LegacyEconomyUserDto;
    rank: number;
    netWorth: number;
}

export interface LeaderboardData {
    entries: LegacyEconomyUserDto[];
    total: number;
    totalPages: number;
}

export interface ShopData {
    settings: EconomySettingsData;
    items: Array<{
        id: number;
        name: string;
        description: string | null;
        price: number;
        roleId: string | null;
        stock: number | null;
        available: boolean;
        purchases: number;
    }>;
}

export class EconomyFinder {
    private readonly users: EconomyUserRepository;
    private readonly settings: EconomySettingsStore;

    public constructor(users: EconomyUserRepository, settings: EconomySettingsStore) {
        this.users = users;
        this.settings = settings;
    }

    public async getBalance(guildId: string, userId: string): Promise<BalanceData> {
        const [settings, user] = await Promise.all([
            this.settings.getSettings(guildId),
            this.users.getOrCreate(asGuildId(guildId), asUserId(userId)),
        ]);
        const richer = await this.users.countRicher(asGuildId(guildId), user.bank, user.cash);
        return { settings, user: userToLegacyDto(user), rank: richer + 1, netWorth: user.netWorth() };
    }

    public async getLeaderboard(guildId: string, page = 1): Promise<LeaderboardData> {
        const perPage = 10;
        const { entries, total } = await this.users.leaderboard(asGuildId(guildId), page, perPage);
        return { entries: entries.map(userToLegacyDto), total, totalPages: Math.max(1, Math.ceil(total / perPage)) };
    }

    public async getShop(guildId: string): Promise<ShopData> {
        const [settings, items] = await Promise.all([
            this.settings.getSettings(guildId),
            this.settings.listItems(guildId, true),
        ]);
        return { settings, items };
    }
}
