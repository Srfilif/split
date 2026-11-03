/**
 * Gestión de warnings: quitar uno, limpiar todos y consultar activos.
 */
import type { UseCase } from '../../../shared/application/use-case.js';
import type { ILogger } from '../../../shared/application/ports.js';
import { asGuildId, asUserId } from '../../../shared/domain/types.js';
import type { ModerationCase } from '../domain/moderation-case.js';
import type { Warning } from '../domain/warning.js';
import type { ModerationCaseRepository, WarningRepository } from '../domain/ports.js';

export type RemoveWarningFailure = 'not_found' | 'not_warn' | 'no_warning' | 'already_inactive';

export type RemoveWarningOutput =
    | { success: true; case: ModerationCase }
    | { success: false; reason: RemoveWarningFailure };

export interface WarningWithCase {
    warning: Warning;
    case: ModerationCase;
}

export class RemoveWarningUseCase
    implements UseCase<{ guildId: string; caseNumber: number }, RemoveWarningOutput>
{
    private readonly cases: ModerationCaseRepository;
    private readonly warnings: WarningRepository;
    private readonly logger: ILogger;

    public constructor(cases: ModerationCaseRepository, warnings: WarningRepository, logger: ILogger) {
        this.cases = cases;
        this.warnings = warnings;
        this.logger = logger;
    }

    public async execute(input: { guildId: string; caseNumber: number }): Promise<RemoveWarningOutput> {
        const found = await this.cases.findByNumber(asGuildId(input.guildId), input.caseNumber);
        if (!found) return { success: false, reason: 'not_found' };
        if (!found.case.isWarn()) return { success: false, reason: 'not_warn' };
        if (!found.warning) return { success: false, reason: 'no_warning' };
        if (!found.warning.isActive) return { success: false, reason: 'already_inactive' };

        await this.warnings.deactivateByCaseId(found.case.id);
        this.logger.info(`[moderation] Warn del caso #${input.caseNumber} removido en ${input.guildId}`);
        return { success: true, case: found.case };
    }
}

export class ClearWarningsUseCase implements UseCase<{ guildId: string; userId: string }, number> {
    private readonly warnings: WarningRepository;
    private readonly logger: ILogger;

    public constructor(warnings: WarningRepository, logger: ILogger) {
        this.warnings = warnings;
        this.logger = logger;
    }

    public async execute(input: { guildId: string; userId: string }): Promise<number> {
        const count = await this.warnings.clearByUser(asGuildId(input.guildId), asUserId(input.userId));
        this.logger.info(`[moderation] ${count} warns limpiados para ${input.userId} en ${input.guildId}`);
        return count;
    }
}

/** Lecturas de warnings (finder, no caso de uso: no cambia estado). */
export class WarningFinder {
    private readonly warnings: WarningRepository;

    public constructor(warnings: WarningRepository) {
        this.warnings = warnings;
    }

    public findActiveByUser(guildId: string, userId: string): Promise<WarningWithCase[]> {
        return this.warnings.findActiveByUser(asGuildId(guildId), asUserId(userId));
    }

    public countActiveByUser(guildId: string, userId: string): Promise<number> {
        return this.warnings.countActiveByUser(asGuildId(guildId), asUserId(userId));
    }
}
