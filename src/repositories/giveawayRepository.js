const db = require('../database');
const Logger = require('../utils/logger');

class GiveawayRepository {
    get prisma() {
        const p = db.getPrisma?.();
        if (!p) throw new Error('[GiveawayRepository] Prisma client no inicializado');
        return p;
    }

    /**
     * Crea un giveaway.
     */
    async createGiveaway(data) {
        return this.prisma.giveaway.create({ data });
    }

    /**
     * Busca un giveaway por el mensaje del panel.
     */
    async getByMessageId(messageId) {
        return this.prisma.giveaway.findUnique({ where: { messageId } });
    }

    /**
     * Giveaway por ID con sus participantes.
     */
    async getById(id, guildId = null) {
        // Con guildId garantiza que el giveaway pertenece al servidor del ejecutor
        if (guildId) {
            return this.prisma.giveaway.findFirst({
                where: { id, guildId },
                include: { entries: true },
            });
        }
        return this.prisma.giveaway.findUnique({
            where: { id },
            include: { entries: true },
        });
    }

    /**
     * Giveaways activos de un servidor.
     */
    async getActive(guildId) {
        return this.prisma.giveaway.findMany({
            where: { guildId, ended: false },
            orderBy: { endsAt: 'asc' },
        });
    }

    /**
     * Giveaways terminados recientemente (para /giveaway list y reroll).
     */
    async getRecentEnded(guildId, limit = 10) {
        return this.prisma.giveaway.findMany({
            where: { guildId, ended: true },
            orderBy: { endedAt: 'desc' },
            take: limit,
        });
    }

    /**
     * Giveaways cuyo tiempo ya venció y aún no se procesan.
     */
    async getExpired(limit = 25) {
        return this.prisma.giveaway.findMany({
            where: { ended: false, endsAt: { lte: new Date() } },
            orderBy: { endsAt: 'asc' },
            take: limit,
        });
    }

    /**
     * Añade una participación. Retorna null si ya existía (conflicto unique).
     */
    async addEntry(giveawayId, userId) {
        try {
            return await this.prisma.giveawayEntry.create({ data: { giveawayId, userId } });
        } catch (err) {
            if (err.code === 'P2002') return null; // ya participaba
            Logger.error(`[GiveawayRepository] addEntry: ${err.message}`);
            throw err;
        }
    }

    /**
     * Número de participantes de un giveaway.
     */
    async countEntries(giveawayId) {
        return this.prisma.giveawayEntry.count({ where: { giveawayId } });
    }

    /**
     * Marca el giveaway como terminado y guarda los ganadores.
     */
    async finishGiveaway(id, winnerIds) {
        return this.prisma.giveaway.update({
            where: { id },
            data: { ended: true, endedAt: new Date(), winners: winnerIds },
        });
    }

    /**
     * Actualiza los ganadores (para reroll) sin re-marcar ended.
     */
    async setWinners(id, winnerIds) {
        return this.prisma.giveaway.update({
            where: { id },
            data: { winners: winnerIds },
        });
    }
}

module.exports = new GiveawayRepository();
