const levelRepository = require('../repositories/levelRepository');
const Logger = require('../utils/logger');
const { xpForLevel, totalXpForLevel, levelFromTotalXp } = require('../utils/xpCurve');

// Cooldown en memoria: guildId:userId → timestamp del último XP
const cooldowns = new Map();

// Limpieza periódica para que el mapa no crezca indefinidamente
setInterval(() => {
    const now = Date.now();
    for (const [key, ts] of cooldowns) {
        if (now - ts > 10 * 60 * 1000) cooldowns.delete(key);
    }
}, 5 * 60 * 1000).unref();

class LevelService {
    // ─────────────────────────────────────────
    // CURVA DE XP
    // ─────────────────────────────────────────

    // La curva de XP vive en src/utils/xpCurve.js (funciones puras, testeables).
    // Estos métodos delegan para mantener la API del servicio sin romper llamadas
    // existentes (ej. rank.js usa levelService.totalXpForLevel).
    xpForLevel(level) {
        return xpForLevel(level);
    }

    totalXpForLevel(level) {
        return totalXpForLevel(level);
    }

    levelFromTotalXp(totalXp) {
        return levelFromTotalXp(totalXp);
    }

    // XP necesaria para pasar del nivel actual al siguiente
    xpForNextLevel(level) {
        return xpForLevel(level + 1);
    }

    // ─────────────────────────────────────────
    // OTORGAR XP
    // ─────────────────────────────────────────

    /**
     * Procesa un mensaje y otorga XP si corresponde.
     * @param {import('discord.js').Message} message
     * @returns {Promise<{awarded:boolean, leveledUp:boolean, newLevel?:number, reward?:{level:number, roleId:string}|null}>}
     */
    async handleMessage(message) {
        const guildId = message.guild.id;
        const userId = message.author.id;

        // Cooldown en memoria (evita consultar settings en cada mensaje)
        const key = `${guildId}:${userId}`;
        const now = Date.now();

        // Cargar settings y verificar que el sistema esté activo
        const settings = await levelRepository.getOrCreateSettings(guildId);
        if (!settings.enabled) return { awarded: false, leveledUp: false };

        // Excluir bots
        if (message.author.bot) return { awarded: false, leveledUp: false };

        // Verificar canales sin XP
        const noXpChannels = Array.isArray(settings.noXpChannels) ? settings.noXpChannels : [];
        if (noXpChannels.includes(message.channelId)) return { awarded: false, leveledUp: false };

        // Verificar roles sin XP
        const noXpRoles = Array.isArray(settings.noXpRoles) ? settings.noXpRoles : [];
        if (noXpRoles.length > 0 && message.member) {
            const hasExcludedRole = message.member.roles.cache.some(r => noXpRoles.includes(r.id));
            if (hasExcludedRole) return { awarded: false, leveledUp: false };
        }

        // Cooldown
        const lastXp = cooldowns.get(key) ?? 0;
        if (now - lastXp < settings.cooldownSeconds * 1000) return { awarded: false, leveledUp: false };
        cooldowns.set(key, now);

        try {
            const record = await levelRepository.getOrCreate(guildId, userId);
            const newXp = record.xp + settings.xpPerMessage;
            const currentLevel = this.levelFromTotalXp(record.xp);
            const newLevel = this.levelFromTotalXp(newXp);

            const updated = await levelRepository.addXp(guildId, userId, settings.xpPerMessage, newLevel);

            // ¿Subió de nivel?
            if (newLevel > currentLevel) {
                const reward = await this._applyReward(guildId, message.member, newLevel);
                await this._announceLevelUp(message, newLevel, settings);

                Logger.info(`[LevelService] ${message.author.tag} subió a nivel ${newLevel} en ${message.guild.name}`);
                return { awarded: true, leveledUp: true, newLevel, reward };
            }

            return { awarded: true, leveledUp: false, level: updated.level };
        } catch (err) {
            Logger.error(`[LevelService] handleMessage: ${err.message}`);
            return { awarded: false, leveledUp: false };
        }
    }

    /**
     * @private
     */
    async _applyReward(guildId, member, newLevel) {
        try {
            const rewards = await levelRepository.listRewards(guildId);
            const reward = rewards.find(r => r.level === newLevel);
            if (!reward || !member) return null;

            const role = member.guild.roles.cache.get(reward.roleId);
            if (!role) return null;

            // No otorgar si ya lo tiene
            if (member.roles.cache.has(reward.roleId)) return null;

            await member.roles.add(role, `Recompensa por alcanzar nivel ${newLevel}`);
            Logger.info(`[LevelService] Rol ${role.name} otorgado a ${member.user.tag} (nivel ${newLevel})`);
            return { level: newLevel, roleId: reward.roleId, roleName: role.name };
        } catch (err) {
            Logger.warn(`[LevelService] No se pudo aplicar recompensa de nivel ${newLevel}: ${err.message}`);
            return null;
        }
    }

    /**
     * @private
     */
    async _announceLevelUp(message, newLevel, settings) {
        try {
            const EmbedUtils = require('../utils/embeds');

            const embed = EmbedUtils.createSuccessEmbed(
                '🎉 ¡Subiste de nivel!',
                `**${message.author}** alcanzó el **nivel ${newLevel}**`
            );

            // Anunciar en canal configurado o en el canal actual
            const targetChannelId = settings.announceChannelId || message.channelId;
            const channel = message.guild.channels.cache.get(targetChannelId) ?? message.channel;

            await channel.send({ embeds: [embed] });
        } catch (err) {
            Logger.warn(`[LevelService] No se pudo anunciar el nivel: ${err.message}`);
        }
    }

    // ─────────────────────────────────────────
    // CONSULTAS
    // ─────────────────────────────────────────

    async getRankData(guildId, userId) {
        const record = await levelRepository.getOrCreate(guildId, userId);
        const rank = await levelRepository.getRank(guildId, userId, record.xp);
        const currentLevel = record.level;
        const currentXp = record.xp;

        const totalForCurrent = this.totalXpForLevel(currentLevel);
        const totalForNext = this.totalXpForLevel(currentLevel + 1);
        const needed = totalForNext - totalForCurrent;
        const progress = Math.max(0, Math.min(100, ((currentXp - totalForCurrent) / needed) * 100));

        return {
            xp: currentXp,
            level: currentLevel,
            rank,
            messageCount: record.messageCount,
            xpForNext: totalForNext,
            progress: Math.round(progress),
            messagesToNext: Math.max(1, Math.ceil((totalForNext - currentXp) / 15)),
        };
    }

    async getLeaderboard(guildId, page = 1, pageSize = 10) {
        const skip = (page - 1) * pageSize;
        const { entries, total } = await levelRepository.getLeaderboard(guildId, pageSize, skip);
        const totalPages = Math.max(1, Math.ceil(total / pageSize));
        return { entries, total, page, totalPages };
    }

    // ─────────────────────────────────────────
    // ADMIN
    // ─────────────────────────────────────────

    async addXp(guildId, userId, amount) {
        const record = await levelRepository.getOrCreate(guildId, userId);
        const newXp = Math.max(0, record.xp + amount);
        const newLevel = this.levelFromTotalXp(newXp);
        await levelRepository.setXp(guildId, userId, newXp, newLevel);
        return { xp: newXp, level: newLevel, leveledUp: newLevel > record.level };
    }

    async resetUser(guildId, userId) {
        await levelRepository.deleteUserLevel(guildId, userId);
        Logger.info(`[LevelService] Nivel reiniciado para ${userId} en ${guildId}`);
    }

    async getSettings(guildId) {
        return levelRepository.getOrCreateSettings(guildId);
    }

    async updateSettings(guildId, data) {
        return levelRepository.updateSettings(guildId, data);
    }

    // ─────────────────────────────────────────
    // RECOMPENSAS
    // ─────────────────────────────────────────

    async listRewards(guildId) {
        return levelRepository.listRewards(guildId);
    }

    async addReward(guildId, level, roleId) {
        const settings = await levelRepository.getOrCreateSettings(guildId);
        return levelRepository.upsertReward(guildId, settings.id, level, roleId);
    }

    async removeReward(guildId, level) {
        return levelRepository.deleteReward(guildId, level);
    }
}

module.exports = new LevelService();
