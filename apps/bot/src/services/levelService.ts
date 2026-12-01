import EmbedUtils from '../utils/embeds.js';
/**
 * Fachada de niveles: conserva la API legacy delegando en @split/core.
 * El I/O de Discord (roles, anuncios) queda aquí.
 */
import { createLevelsModule, levelFromTotalXp, totalXpForLevel, xpForLevel } from '@split/core';
import db from '../database/index.js';
import Logger from '../utils/logger.js';

let mod: any = null;

function ctx() {
    if (!mod) mod = createLevelsModule({ prisma: db.getPrisma() });
    return mod;
}

class LevelService {
    // ── Curva de XP ──────────────────────────────

    xpForLevel(level) {
        return xpForLevel(level);
    }

    totalXpForLevel(level) {
        return totalXpForLevel(level);
    }

    levelFromTotalXp(totalXp) {
        return levelFromTotalXp(totalXp);
    }

    xpForNextLevel(level) {
        return xpForLevel(level + 1);
    }

    // ── Otorgar XP ───────────────────────────────

    async handleMessage(message) {
        try {
            const result = await ctx().awardXp.execute({
                guildId: message.guild.id,
                userId: message.author.id,
                channelId: message.channelId,
                memberRoleIds: message.member ? [...message.member.roles.cache.keys()] : null,
                isBot: message.author.bot,
            });
            if (!result.awarded || !result.leveledUp) return result;
            const reward = await this._applyReward(message.guild.id, message.member, result.newLevel);
            await this._announceLevelUp(message, result.newLevel, result.announceChannelId);
            Logger.info(
                `[LevelService] ${message.author.tag} subió a nivel ${result.newLevel} en ${message.guild.name}`,
            );
            return { awarded: true, leveledUp: true, newLevel: result.newLevel, reward };
        } catch (err) {
            Logger.error(`[LevelService] handleMessage: ${err.message}`);
            return { awarded: false, leveledUp: false };
        }
    }

    async _applyReward(guildId, member, newLevel) {
        try {
            const rewards = await ctx().settings.listRewards(guildId);
            const reward = rewards.find((r) => r.level === newLevel);
            if (!reward || !member) return null;

            const role = member.guild.roles.cache.get(reward.roleId);
            if (!role) return null;

            if (member.roles.cache.has(reward.roleId)) return null;

            await member.roles.add(role, `Recompensa por alcanzar nivel ${newLevel}`);
            Logger.info(`[LevelService] Rol ${role.name} otorgado a ${member.user.tag} (nivel ${newLevel})`);
            return { level: newLevel, roleId: reward.roleId, roleName: role.name };
        } catch (err) {
            Logger.warn(`[LevelService] No se pudo aplicar recompensa de nivel ${newLevel}: ${err.message}`);
            return null;
        }
    }

    async _announceLevelUp(message, newLevel, targetChannelId) {
        try {
            const embed = EmbedUtils.createSuccessEmbed(
                '🎉 ¡Subiste de nivel!',
                `**${message.author}** alcanzó el **nivel ${newLevel}**`,
            );

            const channel = message.guild.channels.cache.get(targetChannelId) ?? message.channel;

            await channel.send({ embeds: [embed] });
        } catch (err) {
            Logger.warn(`[LevelService] No se pudo anunciar el nivel: ${err.message}`);
        }
    }

    // ── Consultas ────────────────────────────────

    async getRankData(guildId, userId) {
        return ctx().finder.getRankData(guildId, userId);
    }

    async getLeaderboard(guildId, page = 1, pageSize = 10) {
        return ctx().finder.getLeaderboard(guildId, page, pageSize);
    }

    // ── Admin ────────────────────────────────────

    async addXp(guildId, userId, amount) {
        return ctx().grantXp.execute({ guildId, userId, amount });
    }

    async resetUser(guildId, userId) {
        await ctx().resetProgress.execute({ guildId, userId });
        Logger.info(`[LevelService] Nivel reiniciado para ${userId} en ${guildId}`);
    }

    async getSettings(guildId) {
        return ctx().settings.getSettings(guildId);
    }

    async updateSettings(guildId, data) {
        return ctx().settings.updateSettings(guildId, data);
    }

    // ── Recompensas ──────────────────────────────

    async listRewards(guildId) {
        return ctx().settings.listRewards(guildId);
    }

    async addReward(guildId, level, roleId) {
        return ctx().settings.upsertReward(guildId, level, roleId);
    }

    async removeReward(guildId, level) {
        return ctx().settings.deleteReward(guildId, level);
    }
}

export default new LevelService();
