/**
 * Advierte a un usuario y dispara la auto-sanción si alcanza el límite.
 * La EJECUCIÓN de la auto-sanción sobre Discord sigue en presentación:
 * este caso de uso solo decide y registra.
 */
import type { UseCase } from '../../../shared/application/use-case.js';
import type { ILogger } from '../../../shared/application/ports.js';
import { asChannelId, asGuildId, asUserId } from '../../../shared/domain/types.js';
import { Reason } from '../domain/reason.js';
import type { ModerationCase } from '../domain/moderation-case.js';
import type { Warning } from '../domain/warning.js';
import type { AutoAction } from '../domain/case-kinds.js';
import type {
    ModerationCaseRepository,
    ModerationConfigRepository,
    WarningRepository,
} from '../domain/ports.js';

export interface WarnUserInput {
    guildId: string;
    userId: string;
    executorId: string;
    reason: string | null;
    channelId: string | null;
}

export interface AutoActionTriggered {
    action: AutoAction;
    duration: number | null;
    caseNumber: number;
}

export interface WarnUserOutput {
    case: ModerationCase;
    warning: Warning;
    autoAction: AutoActionTriggered | null;
}

export class WarnUserUseCase implements UseCase<WarnUserInput, WarnUserOutput> {
    private readonly cases: ModerationCaseRepository;
    private readonly warnings: WarningRepository;
    private readonly configs: ModerationConfigRepository;
    private readonly logger: ILogger;

    public constructor(
        cases: ModerationCaseRepository,
        warnings: WarningRepository,
        configs: ModerationConfigRepository,
        logger: ILogger,
    ) {
        this.cases = cases;
        this.warnings = warnings;
        this.configs = configs;
        this.logger = logger;
    }

    public async execute(input: WarnUserInput): Promise<WarnUserOutput> {
        const guildId = asGuildId(input.guildId);
        const userId = asUserId(input.userId);
        const executorId = asUserId(input.executorId);
        const channelId = input.channelId ? asChannelId(input.channelId) : null;

        const moderationCase = await this.cases.create({
            guildId,
            userId,
            executorId,
            action: 'WARN',
            source: 'MODERATOR',
            reason: Reason.create(input.reason),
            channelId,
            metadata: null,
        });
        const warning = await this.warnings.create(moderationCase.id, guildId, userId);

        const config = await this.configs.getOrCreate(guildId);
        const activeCount = await this.warnings.countActiveByUser(guildId, userId);

        let autoAction: AutoActionTriggered | null = null;
        if (config.shouldTriggerAutoAction(activeCount)) {
            const autoCase = await this.cases.create({
                guildId,
                userId,
                executorId,
                action: config.autoAction,
                source: 'SYSTEM',
                reason: Reason.create(`Auto-acción: límite de ${config.warnLimit} advertencias alcanzado`),
                channelId,
                metadata: { triggeredAt: activeCount, autoAction: true },
            });
            autoAction = {
                action: config.autoAction,
                duration: config.autoDuration,
                caseNumber: autoCase.caseNumber.value,
            };
            this.logger.warn(
                `[moderation] Auto-acción (${config.autoAction}) activada para ${input.userId} en ${input.guildId}`,
            );
        }

        this.logger.info(
            `[moderation] Warn aplicado → Caso #${moderationCase.caseNumber.value} | Usuario ${input.userId}`,
        );
        return { case: moderationCase, warning, autoAction };
    }
}
