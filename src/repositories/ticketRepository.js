const db = require('../database');

class TicketRepository {
    get prisma() {
        const p = db.getPrisma?.();
        if (!p) throw new Error('[TicketRepository] Prisma client no inicializado');
        return p;
    }

    // ─────────────────────────────────────────
    // SETTINGS
    // ─────────────────────────────────────────

    async getOrCreateSettings(guildId) {
        return this.prisma.ticketSettings.upsert({
            where: { guildId },
            update: {},
            create: { guildId },
        });
    }

    async updateSettings(guildId, data) {
        return this.prisma.ticketSettings.upsert({
            where: { guildId },
            update: { ...data, updatedAt: new Date() },
            create: { guildId, ...data },
        });
    }

    /**
     * Incrementa el contador global de tickets y devuelve el nuevo número.
     */
    async nextTicketNumber(guildId) {
        const s = await this.prisma.ticketSettings.update({
            where: { guildId },
            data: { ticketCounter: { increment: 1 } },
        });
        return s.ticketCounter;
    }

    // ─────────────────────────────────────────
    // TICKETS
    // ─────────────────────────────────────────

    /**
     * Crea el registro del ticket.
     */
    async createTicket({ guildId, settingsId, ticketNumber, channelId, userId, reason }) {
        return this.prisma.ticket.create({
            data: {
                guildId,
                settingsId,
                ticketNumber,
                channelId,
                userId,
                reason: reason ?? null,
                status: 'OPEN',
            },
        });
    }

    /**
     * Ticket abierto (OPEN o CLAIMED) de un usuario en un servidor.
     */
    async getOpenTicketByUser(guildId, userId) {
        return this.prisma.ticket.findFirst({
            where: { guildId, userId, status: { not: 'CLOSED' } },
        });
    }

    /**
     * Ticket por canal de Discord.
     */
    async getTicketByChannel(channelId) {
        return this.prisma.ticket.findUnique({ where: { channelId } });
    }

    /**
     * Tickets abiertos (OPEN + CLAIMED) de un servidor.
     */
    async getOpenTickets(guildId) {
        return this.prisma.ticket.findMany({
            where: { guildId, status: { not: 'CLOSED' } },
            orderBy: { createdAt: 'asc' },
        });
    }

    /**
     * Marca el ticket como reclamado por un staff.
     */
    async claimTicket(channelId, staffId) {
        return this.prisma.ticket.update({
            where: { channelId },
            data: { claimedBy: staffId, claimedAt: new Date(), status: 'CLAIMED' },
        });
    }

    /**
     * Marca el ticket como cerrado.
     */
    async closeTicket(channelId, closedBy, closeReason) {
        return this.prisma.ticket.update({
            where: { channelId },
            data: {
                closedBy: closedBy ?? null,
                closeReason: closeReason ?? null,
                closedAt: new Date(),
                status: 'CLOSED',
            },
        });
    }

    /**
     * Historial de tickets de un usuario.
     */
    async getUserTickets(guildId, userId, limit = 10) {
        return this.prisma.ticket.findMany({
            where: { guildId, userId },
            orderBy: { createdAt: 'desc' },
            take: limit,
        });
    }

    /**
     * Cuenta tickets abiertos de un servidor.
     */
    async countOpen(guildId) {
        return this.prisma.ticket.count({
            where: { guildId, status: { not: 'CLOSED' } },
        });
    }
}

module.exports = new TicketRepository();
