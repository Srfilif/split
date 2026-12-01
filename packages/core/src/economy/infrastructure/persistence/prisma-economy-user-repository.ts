/**
 * Adaptadores Prisma de usuarios económicos y registro de transacciones.
 */
import { retryOnUniqueViolation } from '../../../shared/infrastructure/upsert-retry.js';
import type { Prisma, PrismaClient } from '@prisma/client';
import type { GuildId, UserId } from '../../../shared/domain/types.js';
import { InsufficientFundsError } from '../../domain/economy-errors.js';
import type { EconomyUser } from '../../domain/economy-user.js';
import type {
    BalanceSnapshot,
    EconomyTransactionLog,
    EconomyUserRepository,
    TransactionEntry,
    UserDelta,
} from '../../domain/ports.js';
import { toEconomyUser } from './mappers.js';

export class PrismaEconomyUserRepository implements EconomyUserRepository {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async getOrCreate(guildId: GuildId, userId: UserId): Promise<EconomyUser> {
        const settings = await retryOnUniqueViolation(() =>
            this.prisma.economySettings.upsert({
                where: { guildId },
                update: {},
                create: { guildId },
            }),
        );
        const row = await this.prisma.economyUser.upsert({
            where: { guildId_userId: { guildId, userId } },
            update: {},
            create: { guildId, userId, cash: settings.startBalance },
        });
        return toEconomyUser(row);
    }

    public async get(guildId: GuildId, userId: UserId): Promise<EconomyUser | null> {
        const row = await this.prisma.economyUser.findUnique({
            where: { guildId_userId: { guildId, userId } },
        });
        return row ? toEconomyUser(row) : null;
    }

    public async applyDelta(guildId: GuildId, userId: UserId, delta: UserDelta): Promise<EconomyUser> {
        await this.getOrCreate(guildId, userId);
        const data: Prisma.EconomyUserUpdateInput = {};
        if (delta.cash !== undefined) data.cash = { increment: delta.cash };
        if (delta.bank !== undefined) data.bank = { increment: delta.bank };
        if (delta.totalEarned !== undefined) data.totalEarned = { increment: delta.totalEarned };
        if (delta.totalSpent !== undefined) data.totalSpent = { increment: delta.totalSpent };
        if (delta.dailyStreak !== undefined) data.dailyStreak = delta.dailyStreak;
        if (delta.lastDailyAt !== undefined) data.lastDailyAt = delta.lastDailyAt;
        if (delta.lastWorkAt !== undefined) data.lastWorkAt = delta.lastWorkAt;
        const row = await this.prisma.economyUser.update({
            where: { guildId_userId: { guildId, userId } },
            data,
        });
        return toEconomyUser(row);
    }

    public async overwrite(guildId: GuildId, userId: UserId, snapshot: BalanceSnapshot): Promise<EconomyUser> {
        await this.getOrCreate(guildId, userId);
        const row = await this.prisma.economyUser.update({
            where: { guildId_userId: { guildId, userId } },
            data: { cash: snapshot.cash, bank: snapshot.bank, dailyStreak: snapshot.dailyStreak },
        });
        return toEconomyUser(row);
    }

    public async transferCash(guildId: GuildId, fromUserId: UserId, toUserId: UserId, amount: number): Promise<void> {
        await this.prisma.$transaction(async (tx) => {
            const settings = await tx.economySettings.upsert({
                where: { guildId },
                update: {},
                create: { guildId },
            });
            await tx.economyUser.upsert({
                where: { guildId_userId: { guildId, userId: fromUserId } },
                update: {},
                create: { guildId, userId: fromUserId, cash: settings.startBalance },
            });
            await tx.economyUser.upsert({
                where: { guildId_userId: { guildId, userId: toUserId } },
                update: {},
                create: { guildId, userId: toUserId, cash: settings.startBalance },
            });
            const from = await tx.economyUser.findUnique({
                where: { guildId_userId: { guildId, userId: fromUserId } },
            });
            if (!from || from.cash < amount) throw new InsufficientFundsError();
            await tx.economyUser.update({
                where: { guildId_userId: { guildId, userId: fromUserId } },
                data: { cash: { decrement: amount } },
            });
            await tx.economyUser.update({
                where: { guildId_userId: { guildId, userId: toUserId } },
                data: { cash: { increment: amount } },
            });
        });
    }

    public async countRicher(guildId: GuildId, bank: number, cash: number): Promise<number> {
        return this.prisma.economyUser.count({
            where: {
                guildId,
                OR: [{ bank: { gt: bank } }, { bank, cash: { gt: cash } }],
            },
        });
    }

    public async leaderboard(
        guildId: GuildId,
        page: number,
        perPage: number,
    ): Promise<{ entries: EconomyUser[]; total: number }> {
        const where = {
            guildId,
            OR: [{ cash: { gt: 0 } }, { bank: { gt: 0 } }],
        };
        const [rows, total] = await Promise.all([
            this.prisma.economyUser.findMany({
                where,
                orderBy: [{ bank: 'desc' }, { cash: 'desc' }],
                skip: (page - 1) * perPage,
                take: perPage,
            }),
            this.prisma.economyUser.count({ where }),
        ]);
        return { entries: rows.map(toEconomyUser), total };
    }
}

export class PrismaEconomyTransactionLog implements EconomyTransactionLog {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async log(entry: TransactionEntry): Promise<void> {
        // Best-effort como legacy: un fallo de auditoría no rompe la operación.
        await this.prisma.economyTransaction
            .create({
                data: {
                    guildId: entry.guildId,
                    type: entry.type,
                    amount: entry.amount,
                    fromUserId: entry.fromUserId ?? null,
                    toUserId: entry.toUserId ?? null,
                    reason: entry.reason ?? null,
                },
            })
            .catch(() => null);
    }
}
