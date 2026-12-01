/**
 * Puertos del contexto de economía.
 */
import type { GuildId, UserId } from '../../shared/domain/types.js';
import type { EconomyUser } from './economy-user.js';

export interface UserDelta {
    cash?: number;
    bank?: number;
    totalEarned?: number;
    totalSpent?: number;
    dailyStreak?: number;
    lastDailyAt?: Date;
    lastWorkAt?: Date;
}

export interface BalanceSnapshot {
    cash: number;
    bank: number;
    dailyStreak: number;
}

export interface EconomyUserRepository {
    getOrCreate(guildId: GuildId, userId: UserId): Promise<EconomyUser>;
    get(guildId: GuildId, userId: UserId): Promise<EconomyUser | null>;
    applyDelta(guildId: GuildId, userId: UserId, delta: UserDelta): Promise<EconomyUser>;
    overwrite(guildId: GuildId, userId: UserId, snapshot: BalanceSnapshot): Promise<EconomyUser>;
    /** Transferencia atómica. Lanza InsufficientFundsError sin fondos. */
    transferCash(guildId: GuildId, fromUserId: UserId, toUserId: UserId, amount: number): Promise<void>;
    countRicher(guildId: GuildId, bank: number, cash: number): Promise<number>;
    leaderboard(guildId: GuildId, page: number, perPage: number): Promise<{ entries: EconomyUser[]; total: number }>;
}

export interface PurchaseResult {
    item: {
        id: number;
        name: string;
        description: string | null;
        price: number;
        roleId: string | null;
        stock: number | null;
        available: boolean;
        purchases: number;
    };
    user: EconomyUser;
}

/** Compra atómica (fondos + stock). Lanza errores legacy con mensaje estable. */
export interface EconomyShopRepository {
    purchase(guildId: GuildId, userId: UserId, itemId: number, startBalance: number): Promise<PurchaseResult>;
}

export interface TransactionEntry {
    guildId: GuildId;
    type: string;
    amount: number;
    fromUserId?: UserId | null;
    toUserId?: UserId | null;
    reason?: string | null;
}

export interface EconomyTransactionLog {
    log(entry: TransactionEntry): Promise<void>;
}
