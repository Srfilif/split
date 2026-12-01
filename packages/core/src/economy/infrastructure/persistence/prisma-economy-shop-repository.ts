/**
 * Compra atómica en tienda (fondos + stock en una transacción).
 */
import type { PrismaClient } from '@prisma/client';
import type { GuildId, UserId } from '../../../shared/domain/types.js';
import { InsufficientFundsError, ShopError } from '../../domain/economy-errors.js';
import type { EconomyShopRepository, PurchaseResult } from '../../domain/ports.js';
import { toEconomyUser } from './mappers.js';

export class PrismaEconomyShopRepository implements EconomyShopRepository {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async purchase(
        guildId: GuildId,
        userId: UserId,
        itemId: number,
        startBalance: number,
    ): Promise<PurchaseResult> {
        return this.prisma.$transaction(async (tx) => {
            const item = await tx.economyShopItem.findFirst({ where: { id: itemId, guildId } });
            if (!item) throw new ShopError('ITEM_NO_ENCONTRADO');
            if (!item.available) throw new ShopError('ITEM_NO_DISPONIBLE');
            if (item.stock !== null && item.stock <= 0) throw new ShopError('SIN_STOCK');

            const user = await tx.economyUser.upsert({
                where: { guildId_userId: { guildId, userId } },
                update: {},
                create: { guildId, userId, cash: startBalance },
            });
            if (user.cash < item.price) throw new InsufficientFundsError();

            await tx.economyUser.update({
                where: { id: user.id },
                data: {
                    cash: { decrement: item.price },
                    totalSpent: { increment: item.price },
                },
            });

            const updatedItem = await tx.economyShopItem.update({
                where: { id: item.id },
                data: {
                    purchases: { increment: 1 },
                    ...(item.stock !== null ? { stock: { decrement: 1 } } : {}),
                },
            });

            const freshUser = await tx.economyUser.findUnique({ where: { id: user.id } });
            if (!freshUser) throw new Error('Usuario perdido tras la compra');
            return {
                item: {
                    id: updatedItem.id,
                    name: updatedItem.name,
                    description: updatedItem.description,
                    price: updatedItem.price,
                    roleId: updatedItem.roleId,
                    stock: updatedItem.stock,
                    available: updatedItem.available,
                    purchases: updatedItem.purchases,
                },
                user: toEconomyUser(freshUser),
            };
        });
    }
}
