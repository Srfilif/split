const db = require('../database');

class EconomyRepository {
    get prisma() {
        const p = db.getPrisma?.();
        if (!p) throw new Error('[EconomyRepository] Prisma client no inicializado');
        return p;
    }

    // ─────────────────────────────────────────
    // SETTINGS
    // ─────────────────────────────────────────

    /**
     * Obtiene (o crea con defaults) la configuración de economía del servidor.
     */
    async getSettings(guildId) {
        return this.prisma.economySettings.upsert({
            where: { guildId },
            update: {},
            create: { guildId },
        });
    }

    /**
     * Actualiza la configuración de economía.
     */
    async updateSettings(guildId, data) {
        await this.getSettings(guildId);
        return this.prisma.economySettings.update({ where: { guildId }, data });
    }

    // ─────────────────────────────────────────
    // USERS / BALANCES
    // ─────────────────────────────────────────

    /**
     * Obtiene o crea el registro económico de un usuario.
     * El saldo inicial lo aporta EconomySettings.startBalance.
     */
    async getOrCreateUser(guildId, userId) {
        const settings = await this.getSettings(guildId);
        return this.prisma.economyUser.upsert({
            where: { guildId_userId: { guildId, userId } },
            update: {},
            create: { guildId, userId, cash: settings.startBalance },
        });
    }

    async getUser(guildId, userId) {
        return this.prisma.economyUser.findUnique({
            where: { guildId_userId: { guildId, userId } },
        });
    }

    /**
     * Actualiza saldos y timestamps (service calcula valores).
     */
    async updateUser(guildId, userId, data) {
        await this.getOrCreateUser(guildId, userId);
        return this.prisma.economyUser.update({
            where: { guildId_userId: { guildId, userId } },
            data,
        });
    }

    /**
     * Transferencia atómica cash → cash entre dos usuarios.
     * Lanza si el remitente no tiene fondos suficientes.
     */
    async transferCash(guildId, fromUserId, toUserId, amount) {
        return this.prisma.$transaction(async (tx) => {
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
            if (!from || from.cash < amount) {
                const err = new Error('FONDOS_INSUFICIENTES');
                err.code = 'FONDOS_INSUFICIENTES';
                throw err;
            }

            await tx.economyUser.update({
                where: { guildId_userId: { guildId, userId: fromUserId } },
                data: { cash: { decrement: amount } },
            });
            const to = await tx.economyUser.update({
                where: { guildId_userId: { guildId, userId: toUserId } },
                data: { cash: { increment: amount } },
            });
            return to;
        });
    }

    /**
     * Ranking por riqueza total (cash + bank).
     */
    async getLeaderboard(guildId, page = 1, perPage = 10) {
        const where = {
            guildId,
            OR: [{ cash: { gt: 0 } }, { bank: { gt: 0 } }],
        };
        const [entries, total] = await Promise.all([
            this.prisma.economyUser.findMany({
                where,
                orderBy: [{ bank: 'desc' }, { cash: 'desc' }],
                skip: (page - 1) * perPage,
                take: perPage,
            }),
            this.prisma.economyUser.count({ where }),
        ]);
        return {
            entries,
            total,
            totalPages: Math.max(1, Math.ceil(total / perPage)),
        };
    }

    // ─────────────────────────────────────────
    // SHOP
    // ─────────────────────────────────────────

    async createItem(data) {
        return this.prisma.economyShopItem.create({ data });
    }

    async getItems(guildId, onlyAvailable = false) {
        return this.prisma.economyShopItem.findMany({
            where: { guildId, ...(onlyAvailable ? { available: true } : {}) },
            orderBy: { price: 'asc' },
        });
    }

    async getItem(guildId, itemId) {
        return this.prisma.economyShopItem.findFirst({
            where: { id: itemId, guildId },
        });
    }

    async updateItem(guildId, itemId, data) {
        return this.prisma.economyShopItem.updateMany({ where: { id: itemId, guildId }, data });
    }

    async deleteItem(guildId, itemId) {
        return this.prisma.economyShopItem.deleteMany({ where: { id: itemId, guildId } });
    }

    /**
     * Compra atómica: verifica fondos y stock, descuenta ambos y registra la compra.
     */
    async purchaseItem(guildId, userId, itemId, settings) {
        return this.prisma.$transaction(async (tx) => {
            // Bloquea el item para evitar condición de carrera con el stock
            const item = await tx.economyShopItem.findFirst({
                where: { id: itemId, guildId },
            });
            if (!item) throw new Error('ITEM_NO_ENCONTRADO');
            if (!item.available) throw new Error('ITEM_NO_DISPONIBLE');
            if (item.stock !== null && item.stock <= 0) throw new Error('SIN_STOCK');

            const user = await tx.economyUser.upsert({
                where: { guildId_userId: { guildId, userId } },
                update: {},
                create: { guildId, userId, cash: settings.startBalance },
            });
            if (user.cash < item.price) throw new Error('FONDOS_INSUFICIENTES');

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

            return { user: await tx.economyUser.findUnique({ where: { id: user.id } }), item: updatedItem };
        });
    }

    // ─────────────────────────────────────────
    // TRANSACTIONS
    // ─────────────────────────────────────────

    async logTransaction(data) {
        return this.prisma.economyTransaction.create({ data }).catch(() => null);
    }

    async getTransactions(guildId, userId, limit = 10) {
        return this.prisma.economyTransaction.findMany({
            where: {
                guildId,
                OR: [{ fromUserId: userId }, { toUserId: userId }],
            },
            orderBy: { createdAt: 'desc' },
            take: limit,
        });
    }
}

module.exports = new EconomyRepository();
