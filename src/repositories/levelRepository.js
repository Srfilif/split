const db = require('../database');

class LevelRepository {
    get prisma() {
        const p = db.getPrisma?.();
        if (!p) throw new Error('[LevelRepository] Prisma client no inicializado');
        return p;
    }

    // ─────────────────────────────────────────
    // USER LEVEL
    // ─────────────────────────────────────────

    /**
     * Obtiene o crea el registro de nivel de un usuario en un servidor.
     */
    async getOrCreate(guildId, userId) {
        return this.prisma.userLevel.upsert({
            where: { guildId_userId: { guildId, userId } },
            update: {},
            create: { guildId, userId },
        });
    }

    /**
     * Suma XP a un usuario. level se recalcula en el servicio.
     */
    async addXp(guildId, userId, xp, level, messageCount = 1) {
        return this.prisma.userLevel.update({
            where: { guildId_userId: { guildId, userId } },
            data: {
                xp: { increment: xp },
                level,
                messageCount: { increment: messageCount },
                lastXpAt: new Date(),
            },
        });
    }

    /**
     * Fija XP/level directamente (para /givexp y /removexp).
     */
    async setXp(guildId, userId, xp, level) {
        return this.prisma.userLevel.update({
            where: { guildId_userId: { guildId, userId } },
            data: { xp, level },
        });
    }

    /**
     * Posición de un usuario en el ranking por XP (1 = primero).
     * @param {string} guildId
     * @param {string} userId
     * @param {number} [userXp=0] XP actual del usuario (evita segunda query)
     */
    async getRank(guildId, userId, userXp = 0) {
        const better = await this.prisma.userLevel.count({
            where: { guildId, xp: { gt: userXp } },
        });
        return better + 1;
    }

    /**
     * Ranking por XP.
     * @param {number} [limit=10]
     * @param {number} [skip=0]
     */
    async getLeaderboard(guildId, limit = 10, skip = 0) {
        const [entries, total] = await Promise.all([
            this.prisma.userLevel.findMany({
                where: { guildId, xp: { gt: 0 } },
                orderBy: [{ xp: 'desc' }, { level: 'desc' }],
                take: limit,
                skip,
            }),
            this.prisma.userLevel.count({ where: { guildId, xp: { gt: 0 } } }),
        ]);
        return { entries, total };
    }

    /**
     * Cuenta usuarios con nivel en el servidor.
     */
    async countRanked(guildId) {
        return this.prisma.userLevel.count({ where: { guildId, xp: { gt: 0 } } });
    }

    /**
     * Elimina el registro de nivel de un usuario (para /resetnivel admin).
     */
    async deleteUserLevel(guildId, userId) {
        return this.prisma.userLevel.deleteMany({ where: { guildId, userId } });
    }

    // ─────────────────────────────────────────
    // SETTINGS
    // ─────────────────────────────────────────

    async getOrCreateSettings(guildId) {
        return this.prisma.levelSettings.upsert({
            where: { guildId },
            update: {},
            create: { guildId },
        });
    }

    async updateSettings(guildId, data) {
        return this.prisma.levelSettings.upsert({
            where: { guildId },
            update: { ...data, updatedAt: new Date() },
            create: { guildId, ...data },
        });
    }

    // ─────────────────────────────────────────
    // REWARDS
    // ─────────────────────────────────────────

    async listRewards(guildId) {
        return this.prisma.levelReward.findMany({
            where: { guildId },
            orderBy: { level: 'asc' },
        });
    }

    async upsertReward(guildId, settingsId, level, roleId) {
        return this.prisma.levelReward.upsert({
            where: { settingsId_level: { settingsId, level } },
            update: { roleId },
            create: { guildId, settingsId, level, roleId },
        });
    }

    async deleteReward(guildId, level) {
        return this.prisma.levelReward.deleteMany({ where: { guildId, level } });
    }
}

module.exports = new LevelRepository();
