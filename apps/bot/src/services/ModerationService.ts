/**
 * Fachada de compatibilidad: conserva la API del antiguo ModerationService
 * delegando en los casos de uso del contexto de moderación.
 *
 * Los comandos (presentación JS) no cambian; cuando migren a TS llamarán
 * a los casos de uso directamente y esta fachada desaparecerá.
 */
import { moderation } from '../composition.js';
import {
    caseToLegacyDto,
    warningToLegacyDto,
    configToLegacyDto,
    tempBanToLegacyDto,
    modStatsToLegacyDto,
} from '@split/core';

class ModerationService {
    // ─────────────────────────────────────────
    // WARN
    // ─────────────────────────────────────────

    async warnUser({ guildId, userId, executorId, reason, channelId }) {
        const {
            case: moderationCase,
            warning,
            autoAction,
        } = await moderation().warnUser.execute({
            guildId,
            userId,
            executorId,
            reason,
            channelId,
        });
        return {
            moderationCase: caseToLegacyDto(moderationCase),
            warning: warningToLegacyDto(warning, moderationCase),
            autoAction,
        };
    }

    async getWarnings(guildId, userId) {
        const pairs = await moderation().warningFinder.findActiveByUser(guildId, userId);
        return pairs.map(({ warning, case: moderationCase }) => warningToLegacyDto(warning, moderationCase));
    }

    async countWarnings(guildId, userId) {
        return moderation().warningFinder.countActiveByUser(guildId, userId);
    }

    async removeWarn(guildId, caseNumber) {
        const result = await moderation().removeWarning.execute({ guildId, caseNumber });
        if (!result.success) return result;
        return { success: true, moderationCase: caseToLegacyDto(result.case) };
    }

    async clearWarnings(guildId, userId) {
        return moderation().clearWarnings.execute({ guildId, userId });
    }

    // ─────────────────────────────────────────
    // ACCIONES DE MODERACIÓN
    // ─────────────────────────────────────────

    async createCase({
        guildId,
        userId,
        executorId,
        action,
        source = 'MODERATOR' as const,
        reason,
        channelId,
        metadata,
    }) {
        const moderationCase = await moderation().recordCase.execute({
            guildId,
            userId,
            executorId,
            action,
            source,
            reason,
            channelId,
            metadata,
        });
        return caseToLegacyDto(moderationCase);
    }

    async banUser({ guildId, userId, executorId, reason, channelId, deleteMessageDays }) {
        const moderationCase = await moderation().recordCase.ban({
            guildId,
            userId,
            executorId,
            reason,
            channelId,
            deleteMessageDays,
        });
        return caseToLegacyDto(moderationCase);
    }

    async kickUser({ guildId, userId, executorId, reason, channelId }) {
        const moderationCase = await moderation().recordCase.kick({ guildId, userId, executorId, reason, channelId });
        return caseToLegacyDto(moderationCase);
    }

    async timeoutUser({ guildId, userId, executorId, reason, channelId, durationSeconds }) {
        const moderationCase = await moderation().recordCase.timeout({
            guildId,
            userId,
            executorId,
            reason,
            channelId,
            durationSeconds,
        });
        return caseToLegacyDto(moderationCase);
    }

    async untimeoutUser({ guildId, userId, executorId, reason, channelId }) {
        const moderationCase = await moderation().recordCase.untimeout({
            guildId,
            userId,
            executorId,
            reason,
            channelId,
        });
        return caseToLegacyDto(moderationCase);
    }

    async unbanUser({ guildId, userId, executorId, reason }) {
        const moderationCase = await moderation().recordCase.unban({ guildId, userId, executorId, reason });
        return caseToLegacyDto(moderationCase);
    }

    async softbanUser({ guildId, userId, executorId, reason, channelId }) {
        const moderationCase = await moderation().recordCase.softban({
            guildId,
            userId,
            executorId,
            reason,
            channelId,
        });
        return caseToLegacyDto(moderationCase);
    }

    async tempbanUser({ guildId, userId, executorId, reason, channelId, durationSeconds, expiresAt }) {
        const moderationCase = await moderation().recordCase.tempban({
            guildId,
            userId,
            executorId,
            reason,
            channelId,
            durationSeconds,
            expiresAt,
        });
        return caseToLegacyDto(moderationCase);
    }

    async purgeUser({ guildId, executorId, channelId, count }) {
        const moderationCase = await moderation().recordCase.purge({ guildId, executorId, channelId, count });
        return caseToLegacyDto(moderationCase);
    }

    // ─────────────────────────────────────────
    // HISTORY & STATS
    // ─────────────────────────────────────────

    async getUserHistory(guildId, userId, page = 1, pageSize = 10) {
        const { cases, total } = await moderation().caseFinder.getUserHistory(guildId, userId, page, pageSize);
        return {
            cases: cases.map(({ case: c, warning }) => caseToLegacyDto(c, warning)),
            total,
        };
    }

    async getCaseByNumber(guildId, caseNumber) {
        const found = await moderation().caseFinder.getCaseByNumber(guildId, caseNumber);
        if (!found) return null;
        return caseToLegacyDto(found.case, found.warning);
    }

    async getModeratorStats(guildId, executorId) {
        const { byAction, total } = await moderation().caseFinder.getModeratorStats(guildId, executorId);
        return modStatsToLegacyDto(byAction, total);
    }

    // ─────────────────────────────────────────
    // CONFIG
    // ─────────────────────────────────────────

    async getConfig(guildId) {
        const config = await moderation().configFinder.get(guildId);
        return configToLegacyDto(config);
    }

    async updateConfig(
        guildId,
        { warnLimit, autoAction, autoDuration }: { warnLimit?: number; autoAction?: string; autoDuration?: number },
    ) {
        const patch: Record<string, unknown> = {};
        if (warnLimit !== undefined) patch.warnLimit = warnLimit;
        if (autoAction !== undefined) patch.autoAction = autoAction;
        if (autoDuration !== undefined) patch.autoDuration = autoDuration;
        const config = await moderation().updateConfig.execute({ guildId, patch });
        return configToLegacyDto(config);
    }

    // ─────────────────────────────────────────
    // TEMPBANS
    // ─────────────────────────────────────────

    async createTempBan({ guildId, userId, moderatorId, reason, expiresAt }) {
        const tempBan = await moderation().scheduleTempBan.execute({
            guildId,
            userId,
            moderatorId,
            reason,
            expiresAt,
        });
        return tempBanToLegacyDto(tempBan);
    }

    async cancelTempBan(guildId, userId) {
        const tempBan = await moderation().cancelTempBan.execute({ guildId, userId });
        return tempBan ? tempBanToLegacyDto(tempBan) : null;
    }
}

export default new ModerationService();
