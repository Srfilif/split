/**
 * Registra casos de moderación. Un solo módulo concentra el conocimiento
 * de qué metadata lleva cada acción (antes disperso en el servicio).
 */
import type { UseCase } from '../../shared/application/use-case.js';
import type { ILogger } from '../../shared/application/ports.js';
import { asChannelId, asGuildId, asUserId } from '../../shared/domain/types.js';
import { Reason } from '../domain/reason.js';
import type { ModerationCase } from '../domain/moderation-case.js';
import type { ModerationAction, ModerationSource } from '../domain/case-kinds.js';
import type { ModerationCaseRepository } from '../domain/ports.js';

export interface RecordCaseInput {
    guildId: string;
    userId: string;
    executorId: string | null;
    action: ModerationAction;
    source?: ModerationSource;
    reason: string | null;
    channelId?: string | null;
    metadata?: Record<string, unknown> | null;
}

interface ActorInput {
    guildId: string;
    userId: string;
    executorId: string;
    reason: string | null;
    channelId?: string | null;
}

export class RecordCaseUseCase implements UseCase<RecordCaseInput, ModerationCase> {
    private readonly cases: ModerationCaseRepository;
    private readonly logger: ILogger;

    public constructor(cases: ModerationCaseRepository, logger: ILogger) {
        this.cases = cases;
        this.logger = logger;
    }

    public async execute(input: RecordCaseInput): Promise<ModerationCase> {
        const moderationCase = await this.cases.create({
            guildId: asGuildId(input.guildId),
            userId: asUserId(input.userId),
            executorId: input.executorId ? asUserId(input.executorId) : null,
            action: input.action,
            source: input.source ?? 'MODERATOR',
            reason: Reason.create(input.reason),
            channelId: input.channelId ? asChannelId(input.channelId) : null,
            metadata: input.metadata ?? null,
        });
        this.logger.info(
            `[moderation] Caso #${moderationCase.caseNumber.value} creado → Acción: ${input.action} | Usuario: ${input.userId}`,
        );
        return moderationCase;
    }

    public ban(input: ActorInput & { deleteMessageDays?: number }): Promise<ModerationCase> {
        return this.execute({
            ...input,
            action: 'BAN',
            metadata: { deleteMessageDays: input.deleteMessageDays ?? 0 },
        });
    }

    public kick(input: ActorInput): Promise<ModerationCase> {
        return this.execute({ ...input, action: 'KICK' });
    }

    public timeout(input: ActorInput & { durationSeconds: number }): Promise<ModerationCase> {
        return this.execute({
            ...input,
            action: 'TIMEOUT',
            metadata: { durationSeconds: input.durationSeconds },
        });
    }

    public untimeout(input: ActorInput): Promise<ModerationCase> {
        return this.execute({ ...input, action: 'UNTIMEOUT' });
    }

    public unban(input: ActorInput): Promise<ModerationCase> {
        return this.execute({ ...input, action: 'UNBAN' });
    }

    public softban(input: ActorInput): Promise<ModerationCase> {
        return this.execute({ ...input, action: 'SOFTBAN', metadata: { deleteMessageDays: 7 } });
    }

    public tempban(input: ActorInput & { durationSeconds: number; expiresAt: Date }): Promise<ModerationCase> {
        return this.execute({
            ...input,
            action: 'BAN',
            metadata: {
                deleteMessageDays: 0,
                tempban: true,
                durationSeconds: input.durationSeconds,
                expiresAt: input.expiresAt.toISOString(),
            },
        });
    }

    public purge(input: {
        guildId: string;
        executorId: string;
        channelId: string;
        count: number;
    }): Promise<ModerationCase> {
        return this.execute({
            guildId: input.guildId,
            userId: input.executorId,
            executorId: input.executorId,
            action: 'PURGE',
            source: 'MODERATOR',
            reason: `Purga de ${input.count} mensajes`,
            channelId: input.channelId,
            metadata: { count: input.count, targetChannelId: input.channelId },
        });
    }
}
