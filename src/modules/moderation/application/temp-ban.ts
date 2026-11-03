/**
 * Baneos temporales: programar, cancelar y procesar vencidos.
 * El procesado orquesta repositorio + gateway de Discord + registro del caso.
 */
import type { UseCase } from '../../../shared/application/use-case.js';
import type { IClock, ILogger } from '../../../shared/application/ports.js';
import { asGuildId, asUserId } from '../../../shared/domain/types.js';
import type { TempBan } from '../domain/temp-ban.js';
import type { ModerationGateway, TempBanRepository } from '../domain/ports.js';
import type { RecordCaseUseCase } from './record-case.js';

export interface ScheduleTempBanInput {
    guildId: string;
    userId: string;
    moderatorId: string;
    reason: string | null;
    expiresAt: Date;
}

export class ScheduleTempBanUseCase implements UseCase<ScheduleTempBanInput, TempBan> {
    private readonly tempBans: TempBanRepository;

    public constructor(tempBans: TempBanRepository) {
        this.tempBans = tempBans;
    }

    public execute(input: ScheduleTempBanInput): Promise<TempBan> {
        return this.tempBans.create({
            guildId: asGuildId(input.guildId),
            userId: asUserId(input.userId),
            moderatorId: asUserId(input.moderatorId),
            reason: input.reason,
            expiresAt: input.expiresAt,
        });
    }
}

export class CancelTempBanUseCase implements UseCase<{ guildId: string; userId: string }, TempBan | null> {
    private readonly tempBans: TempBanRepository;

    public constructor(tempBans: TempBanRepository) {
        this.tempBans = tempBans;
    }

    public execute(input: { guildId: string; userId: string }): Promise<TempBan | null> {
        return this.tempBans.cancelActive(asGuildId(input.guildId), asUserId(input.userId));
    }
}

export interface ExpiredTempBansOutput {
    processed: number;
    unbanned: number;
    skipped: number;
}

export class ProcessExpiredTempBansUseCase implements UseCase<number, ExpiredTempBansOutput> {
    private readonly tempBans: TempBanRepository;
    private readonly recordCase: RecordCaseUseCase;
    private readonly gateway: ModerationGateway;
    private readonly clock: IClock;
    private readonly logger: ILogger;
    private readonly botUserId: string;

    public constructor(
        tempBans: TempBanRepository,
        recordCase: RecordCaseUseCase,
        gateway: ModerationGateway,
        clock: IClock,
        logger: ILogger,
        botUserId: string,
    ) {
        this.tempBans = tempBans;
        this.recordCase = recordCase;
        this.gateway = gateway;
        this.clock = clock;
        this.logger = logger;
        this.botUserId = botUserId;
    }

    public async execute(limit = 50): Promise<ExpiredTempBansOutput> {
        const expired = await this.tempBans.findExpired(limit);
        let processed = 0;
        let unbanned = 0;
        let skipped = 0;

        for (const ban of expired) {
            if (!ban.isExpired(this.clock.now())) continue;
            const outcome = await this.gateway.unban(ban.guildId, ban.userId, 'TempBan expirado');
            if (outcome === 'guild-unavailable') {
                // No se completa: se reintenta en la próxima pasada.
                skipped += 1;
                continue;
            }
            await this.recordCase.unban({
                guildId: ban.guildId,
                userId: ban.userId,
                executorId: this.botUserId,
                reason: `TempBan expirado (caso original: ${ban.reason ?? 'sin razón'})`,
            });
            await this.gateway.notifyTempBanExpired(ban.guildId, ban.userId);
            ban.complete();
            await this.tempBans.save(ban);
            processed += 1;
            if (outcome === 'unbanned') unbanned += 1;
            this.logger.info(`[moderation] TempBan expirado procesado para ${ban.userId} en ${ban.guildId}`);
        }

        return { processed, unbanned, skipped };
    }
}
