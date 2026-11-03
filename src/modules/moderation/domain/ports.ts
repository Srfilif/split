/**
 * Puertos de salida del contexto: lo que la aplicación necesita
 * de persistencia y de Discord, sin conocer implementaciones.
 */
import type { ModerationCase, NewModerationCaseProps } from './moderation-case.js';
import type { Warning } from './warning.js';
import type { ModerationConfig } from './moderation-config.js';
import type { NewTempBanProps, TempBan } from './temp-ban.js';
import type { GuildId, UserId } from '../../../shared/domain/types.js';
import type { ModerationAction } from './case-kinds.js';

export interface CaseWithWarning {
    case: ModerationCase;
    warning: Warning | null;
}

export interface ModerationCaseRepository {
    /** Crea el caso asignando el número correlativo en transacción. */
    create(input: NewModerationCaseProps): Promise<ModerationCase>;
    findByNumber(guildId: GuildId, caseNumber: number): Promise<CaseWithWarning | null>;
    findUserHistory(
        guildId: GuildId,
        userId: UserId,
        limit: number,
        offset: number,
    ): Promise<{ cases: CaseWithWarning[]; total: number }>;
    countByModerator(
        guildId: GuildId,
        executorId: UserId,
    ): Promise<{ byAction: Array<{ action: ModerationAction; count: number }>; total: number }>;
}

export interface WarningRepository {
    create(caseId: number, guildId: GuildId, userId: UserId): Promise<Warning>;
    findActiveByUser(guildId: GuildId, userId: UserId): Promise<Array<{ warning: Warning; case: ModerationCase }>>;
    countActiveByUser(guildId: GuildId, userId: UserId): Promise<number>;
    deactivateByCaseId(caseId: number): Promise<void>;
    clearByUser(guildId: GuildId, userId: UserId): Promise<number>;
}

export interface ModerationConfigRepository {
    getOrCreate(guildId: GuildId): Promise<ModerationConfig>;
    save(config: ModerationConfig): Promise<ModerationConfig>;
}

export interface TempBanRepository {
    create(input: NewTempBanProps): Promise<TempBan>;
    findExpired(limit: number): Promise<TempBan[]>;
    save(tempBan: TempBan): Promise<TempBan>;
    cancelActive(guildId: GuildId, userId: UserId): Promise<TempBan | null>;
}

export type UnbanResult = 'unbanned' | 'already-unbanned' | 'guild-unavailable';

/** Efectos sobre Discord que el scheduler necesita. */
export interface ModerationGateway {
    unban(guildId: GuildId, userId: UserId, reason: string): Promise<UnbanResult>;
    notifyTempBanExpired(guildId: GuildId, userId: UserId): Promise<'sent' | 'failed'>;
}
