const db = require('../database');

class SuggestionRepository {
    get prisma() {
        const p = db.getPrisma?.();
        if (!p) throw new Error('[SuggestionRepository] Prisma client no inicializado');
        return p;
    }

    // ─────────────────────────────────────────
    // SETTINGS
    // ─────────────────────────────────────────

    async getOrCreateSettings(guildId) {
        return this.prisma.suggestionSettings.upsert({
            where: { guildId },
            update: {},
            create: { guildId },
        });
    }

    async updateSettings(guildId, data) {
        return this.prisma.suggestionSettings.upsert({
            where: { guildId },
            update: { ...data, updatedAt: new Date() },
            create: { guildId, ...data },
        });
    }

    /**
     * Incrementa el contador y devuelve el número de sugerencia para este guild.
     */
    async nextNumber(guildId) {
        // El contador se deriva del último número usado
        const last = await this.prisma.suggestion.findFirst({
            where: { guildId },
            orderBy: { number: 'desc' },
            select: { number: true },
        });
        return (last?.number ?? 0) + 1;
    }

    // ─────────────────────────────────────────
    // SUGGESTIONS
    // ─────────────────────────────────────────

    async createSuggestion({ guildId, settingsId, number, userId, content }) {
        return this.prisma.suggestion.create({
            data: {
                guildId,
                settingsId,
                number,
                userId,
                content,
                status: 'PENDING',
            },
        });
    }

    async getById(id) {
        return this.prisma.suggestion.findUnique({
            where: { id },
            include: { votes: true },
        });
    }

    // ─────────────────────────────────────────
    // VOTOS
    // ─────────────────────────────────────────

    /**
     * Registra o actualiza el voto de un usuario.
     * @returns {{vote, changed:boolean, flipped:boolean}}
     */
    async upsertVote(suggestionId, userId, direction) {
        const existing = await this.prisma.suggestionVote.findUnique({
            where: { suggestionId_userId: { suggestionId, userId } },
        });

        // Mismo voto repetido → sin cambios
        if (existing && existing.direction === direction)
            return { vote: existing, changed: false, flipped: false };

        // Voto contrario → cambia de lado
        if (existing) {
            const vote = await this.prisma.suggestionVote.update({
                where: { id: existing.id },
                data: { direction },
            });
            return { vote, changed: true, flipped: true };
        }

        // Voto nuevo
        const vote = await this.prisma.suggestionVote.create({
            data: { suggestionId, userId, direction },
        });
        return { vote, changed: true, flipped: false };
    }

    /**
     * Cuenta votos por dirección.
     */
    async countVotes(suggestionId) {
        const rows = await this.prisma.suggestionVote.groupBy({
            by: ['direction'],
            where: { suggestionId },
            _count: { direction: true },
        });
        const result = { up: 0, down: 0 };
        for (const row of rows) {
            if (row.direction) result.up = row._count.direction;
            else result.down = row._count.direction;
        }
        return result;
    }

    async getByNumber(guildId, number) {
        return this.prisma.suggestion.findUnique({
            where: { guildId_number: { guildId, number } },
        });
    }

    async setMessageId(id, messageId) {
        return this.prisma.suggestion.update({
            where: { id },
            data: { messageId },
        });
    }

    /**
     * Marca una sugerencia como aprobada o rechazada.
     */
    async review(id, status, reviewedBy, reviewNote) {
        return this.prisma.suggestion.update({
            where: { id },
            data: {
                status,
                reviewedBy: reviewedBy ?? null,
                reviewNote: reviewNote ?? null,
                reviewedAt: new Date(),
            },
        });
    }

    /**
     * Sugerencias de un servidor por estado.
     */
    async listByStatus(guildId, status, limit = 10) {
        return this.prisma.suggestion.findMany({
            where: { guildId, status },
            orderBy: { number: 'desc' },
            take: limit,
        });
    }

    /**
     * Historial de sugerencias de un usuario.
     */
    async listByUser(guildId, userId, limit = 10) {
        return this.prisma.suggestion.findMany({
            where: { guildId, userId },
            orderBy: { number: 'desc' },
            take: limit,
        });
    }

    /**
     * Cuenta sugerencias por estado (para estadísticas).
     */
    async countByStatus(guildId) {
        const rows = await this.prisma.suggestion.groupBy({
            by: ['status'],
            where: { guildId },
            _count: { status: true },
        });
        const result = { PENDING: 0, APPROVED: 0, REJECTED: 0 };
        for (const row of rows) result[row.status] = row._count.status;
        return result;
    }
}

module.exports = new SuggestionRepository();
