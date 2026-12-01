import type { EconomyUser as EconomyUserRow } from '@prisma/client';
import { asGuildId, asUserId } from '../../../shared/domain/types.js';
import { EconomyUser } from '../../domain/economy-user.js';

export function toEconomyUser(row: EconomyUserRow): EconomyUser {
    return EconomyUser.reconstitute(row.id, {
        guildId: asGuildId(row.guildId),
        userId: asUserId(row.userId),
        cash: row.cash,
        bank: row.bank,
        totalEarned: row.totalEarned,
        totalSpent: row.totalSpent,
        dailyStreak: row.dailyStreak,
        lastDailyAt: row.lastDailyAt,
        lastWorkAt: row.lastWorkAt,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    });
}
