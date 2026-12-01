/**
 * Mapeo Prisma ↔ dominio. Toda la traducción vive aquí:
 * ni el dominio conoce a Prisma ni Prisma sale de infraestructura.
 */
import type {
    ModerationCase as PrismaModerationCase,
    ModerationConfig as PrismaModerationConfig,
    TempBan as PrismaTempBan,
    Warning as PrismaWarning,
} from '@prisma/client';
import { InvariantViolationError } from '../../../../shared/domain/errors.js';
import { asChannelId, asGuildId, asUserId } from '../../../../shared/domain/types.js';
import { CaseNumber } from '../../domain/case-number.js';
import { Reason } from '../../domain/reason.js';
import { ModerationCase } from '../../domain/moderation-case.js';
import { Warning } from '../../domain/warning.js';
import { ModerationConfig } from '../../domain/moderation-config.js';
import { TempBan } from '../../domain/temp-ban.js';
import type { ModerationAction, ModerationSource } from '../../domain/case-kinds.js';
import { isAutoAction } from '../../domain/case-kinds.js';

function toMetadata(value: unknown): Record<string, unknown> | null {
    if (value === null || value === undefined) return null;
    if (typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
    return null;
}

export function toModerationCase(row: PrismaModerationCase): ModerationCase {
    return ModerationCase.reconstitute(row.id, {
        guildId: asGuildId(row.guildId),
        caseNumber: CaseNumber.create(row.caseNumber),
        userId: asUserId(row.userId),
        executorId: row.executorId ? asUserId(row.executorId) : null,
        action: row.action as ModerationAction,
        source: row.source as ModerationSource,
        reason: Reason.create(row.reason),
        channelId: row.channelId ? asChannelId(row.channelId) : null,
        metadata: toMetadata(row.metadata),
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    });
}

export function toWarning(row: PrismaWarning): Warning {
    return Warning.reconstitute(row.id, {
        caseId: row.caseId,
        guildId: asGuildId(row.guildId),
        userId: asUserId(row.userId),
        active: row.active,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    });
}

export function toModerationConfig(row: PrismaModerationConfig): ModerationConfig {
    if (!isAutoAction(row.autoAction)) {
        throw new InvariantViolationError(`autoAction corrupta en BD: ${row.autoAction}`);
    }
    return ModerationConfig.reconstitute(row.id, {
        guildId: asGuildId(row.guildId),
        warnLimit: row.warnLimit,
        autoAction: row.autoAction,
        autoDuration: row.autoDuration,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    });
}

export function toTempBan(row: PrismaTempBan): TempBan {
    return TempBan.reconstitute(row.id, {
        guildId: asGuildId(row.guildId),
        userId: asUserId(row.userId),
        moderatorId: asUserId(row.moderatorId),
        reason: row.reason,
        expiresAt: row.expiresAt,
        completed: row.completed,
        createdAt: row.createdAt,
    });
}
