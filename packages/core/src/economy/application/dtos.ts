/**
 * DTOs legacy: la presentación JS consume estas formas sin cambios.
 */
import type { EconomyUser } from '../domain/economy-user.js';

export interface LegacyEconomyUserDto {
    id: number;
    guildId: string;
    userId: string;
    cash: number;
    bank: number;
    totalEarned: number;
    totalSpent: number;
    dailyStreak: number;
    lastDailyAt: Date | null;
    lastWorkAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

export function userToLegacyDto(user: EconomyUser): LegacyEconomyUserDto {
    const snapshot = user.snapshot();
    return {
        id: user.id,
        guildId: snapshot.guildId,
        userId: snapshot.userId,
        cash: snapshot.cash,
        bank: snapshot.bank,
        totalEarned: snapshot.totalEarned,
        totalSpent: snapshot.totalSpent,
        dailyStreak: snapshot.dailyStreak,
        lastDailyAt: snapshot.lastDailyAt,
        lastWorkAt: snapshot.lastWorkAt,
        createdAt: snapshot.createdAt,
        updatedAt: snapshot.updatedAt,
    };
}
