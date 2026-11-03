/**
 * DTOs legacy: las formas exactas que la presentación JS actual consume.
 * La fachada los devuelve sin transformar; cuando la presentación migre a TS,
 * estos DTOs se sustituyen por los tipos del dominio.
 */
import type { ModerationCase } from '../domain/moderation-case.js';
import type { Warning } from '../domain/warning.js';
import type { ModerationConfig } from '../domain/moderation-config.js';
import type { TempBan } from '../domain/temp-ban.js';
import type { ModerationAction } from '../domain/case-kinds.js';

export interface LegacyCaseDto {
    id: number;
    caseNumber: number;
    guildId: string;
    userId: string;
    executorId: string | null;
    action: string;
    source: string;
    reason: string | null;
    channelId: string | null;
    metadata: Record<string, unknown> | null;
    createdAt: Date;
    updatedAt: Date;
    warning?: LegacyWarningDto | null;
}

export interface LegacyWarningDto {
    id: number;
    caseId: number;
    guildId: string;
    userId: string;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
    case?: { caseNumber: number; reason: string | null; executorId: string | null };
}

export interface LegacyConfigDto {
    id: number;
    guildId: string;
    warnLimit: number;
    autoAction: string;
    autoDuration: number | null;
    createdAt: Date;
    updatedAt: Date;
}

export interface LegacyTempBanDto {
    id: number;
    guildId: string;
    userId: string;
    moderatorId: string;
    reason: string | null;
    expiresAt: Date;
    completed: boolean;
    createdAt: Date;
}

export interface LegacyModStatsDto {
    stats: Array<{ action: string; _count: { action: number } }>;
    total: number;
}

export function caseToLegacyDto(c: ModerationCase, warning?: Warning | null): LegacyCaseDto {
    const dto: LegacyCaseDto = {
        id: c.id,
        caseNumber: c.caseNumber.value,
        guildId: c.guildId,
        userId: c.userId,
        executorId: c.executorId,
        action: c.action,
        source: c.source,
        reason: c.reason.value,
        channelId: c.channelId,
        metadata: c.metadata,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
    };
    if (warning !== undefined) {
        dto.warning = warning ? warningToLegacyDto(warning) : null;
    }
    return dto;
}

export function warningToLegacyDto(w: Warning, c?: ModerationCase): LegacyWarningDto {
    const dto: LegacyWarningDto = {
        id: w.id,
        caseId: w.caseId,
        guildId: w.guildId,
        userId: w.userId,
        active: w.isActive,
        createdAt: w.createdAt,
        updatedAt: w.updatedAt,
    };
    if (c) {
        dto.case = { caseNumber: c.caseNumber.value, reason: c.reason.value, executorId: c.executorId };
    }
    return dto;
}

export function configToLegacyDto(c: ModerationConfig): LegacyConfigDto {
    return {
        id: c.id,
        guildId: c.guildId,
        warnLimit: c.warnLimit,
        autoAction: c.autoAction,
        autoDuration: c.autoDuration,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
    };
}

export function tempBanToLegacyDto(t: TempBan): LegacyTempBanDto {
    return {
        id: t.id,
        guildId: t.guildId,
        userId: t.userId,
        moderatorId: t.moderatorId,
        reason: t.reason,
        expiresAt: t.expiresAt,
        completed: t.isCompleted,
        createdAt: t.createdAt,
    };
}

export function modStatsToLegacyDto(
    byAction: Array<{ action: ModerationAction; count: number }>,
    total: number,
): LegacyModStatsDto {
    return {
        stats: byAction.map((row) => ({ action: row.action, _count: { action: row.count } })),
        total,
    };
}
