/**
 * Lecturas del contexto (finders): historial, caso por número,
 * estadísticas de moderador y configuración.
 */
import { asGuildId, asUserId } from '../../../shared/domain/types.js';
import type { ModerationConfig } from '../domain/moderation-config.js';
import type { ModerationAction } from '../domain/case-kinds.js';
import type {
    CaseWithWarning,
    ModerationCaseRepository,
    ModerationConfigRepository,
} from '../domain/ports.js';

export class ModerationCaseFinder {
    private readonly cases: ModerationCaseRepository;

    public constructor(cases: ModerationCaseRepository) {
        this.cases = cases;
    }

    public getUserHistory(
        guildId: string,
        userId: string,
        page = 1,
        pageSize = 10,
    ): Promise<{ cases: CaseWithWarning[]; total: number }> {
        return this.cases.findUserHistory(asGuildId(guildId), asUserId(userId), pageSize, (page - 1) * pageSize);
    }

    public getCaseByNumber(guildId: string, caseNumber: number): Promise<CaseWithWarning | null> {
        return this.cases.findByNumber(asGuildId(guildId), caseNumber);
    }

    public getModeratorStats(
        guildId: string,
        executorId: string,
    ): Promise<{ byAction: Array<{ action: ModerationAction; count: number }>; total: number }> {
        return this.cases.countByModerator(asGuildId(guildId), asUserId(executorId));
    }
}

export class ModerationConfigFinder {
    private readonly configs: ModerationConfigRepository;

    public constructor(configs: ModerationConfigRepository) {
        this.configs = configs;
    }

    public get(guildId: string): Promise<ModerationConfig> {
        return this.configs.getOrCreate(asGuildId(guildId));
    }
}
