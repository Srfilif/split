/**
 * Casos de uso de giveaways. Devuelven uniones honestas; el I/O de
 * Discord (paneles, anuncios, respuestas) queda en la fachada.
 */
import type { UseCase } from '../../shared/application/use-case.js';
import type { IClock } from '../../shared/application/ports.js';
import { GIVEAWAY_MAX_DURATION_SECONDS, GIVEAWAY_MIN_DURATION_SECONDS, drawWinners } from '../domain/giveaway.js';
import type { GiveawayData, GiveawayRepository, GiveawaySummary } from '../domain/ports.js';

export interface StartGiveawayInput {
    guildId: string;
    channelId: string;
    prize: string;
    durationSeconds: number | null;
    winnerCount: number;
    hostId: string;
    requiredRoleId: string | null;
}

export type StartGiveawayResult =
    { created: true; giveaway: GiveawayData } | { created: false; error: 'INVALID_DURATION' | 'OUT_OF_RANGE' };

export class StartGiveawayUseCase implements UseCase<StartGiveawayInput, StartGiveawayResult> {
    private readonly giveaways: GiveawayRepository;
    private readonly clock: IClock;

    public constructor(giveaways: GiveawayRepository, clock: IClock) {
        this.giveaways = giveaways;
        this.clock = clock;
    }

    public async execute(input: StartGiveawayInput): Promise<StartGiveawayResult> {
        if (!input.durationSeconds) return { created: false, error: 'INVALID_DURATION' };
        if (
            input.durationSeconds < GIVEAWAY_MIN_DURATION_SECONDS ||
            input.durationSeconds > GIVEAWAY_MAX_DURATION_SECONDS
        ) {
            return { created: false, error: 'OUT_OF_RANGE' };
        }
        const now = this.clock.now().getTime();
        const giveaway = await this.giveaways.create({
            guildId: input.guildId,
            channelId: input.channelId,
            messageId: `pending-${now}`,
            prize: input.prize,
            winnerCount: input.winnerCount,
            hostId: input.hostId,
            requiredRoleId: input.requiredRoleId,
            endsAt: new Date(now + input.durationSeconds * 1000),
        });
        return { created: true, giveaway };
    }
}

export type EnterGiveawayResult =
    | { ok: true; giveaway: GiveawayData; entries: number }
    | { ok: false; error: 'ENDED' }
    | { ok: false; error: 'MISSING_ROLE'; roleId: string }
    | { ok: false; error: 'DUPLICATE'; prize: string };

export class EnterGiveawayUseCase implements UseCase<
    { giveawayId: number; userId: string; hasRole: (roleId: string) => boolean },
    EnterGiveawayResult
> {
    private readonly giveaways: GiveawayRepository;

    public constructor(giveaways: GiveawayRepository) {
        this.giveaways = giveaways;
    }

    public async execute(input: {
        giveawayId: number;
        userId: string;
        hasRole: (roleId: string) => boolean;
    }): Promise<EnterGiveawayResult> {
        const giveaway = await this.giveaways.getById(input.giveawayId);
        if (!giveaway || giveaway.ended) return { ok: false, error: 'ENDED' };
        if (giveaway.requiredRoleId && !input.hasRole(giveaway.requiredRoleId)) {
            return { ok: false, error: 'MISSING_ROLE', roleId: giveaway.requiredRoleId };
        }
        const added = await this.giveaways.addEntry(giveaway.id, input.userId);
        if (!added) return { ok: false, error: 'DUPLICATE', prize: giveaway.prize };
        const entries = await this.giveaways.countEntries(giveaway.id);
        return { ok: true, giveaway, entries };
    }
}

export interface FinishGiveawayResult {
    giveaway: GiveawayData;
    winnerIds: string[];
}

export class FinishGiveawayUseCase implements UseCase<
    { giveawayId: number; guildId?: string | null },
    FinishGiveawayResult | null
> {
    private readonly giveaways: GiveawayRepository;
    private readonly random: () => number;

    public constructor(giveaways: GiveawayRepository, random: () => number = Math.random) {
        this.giveaways = giveaways;
        this.random = random;
    }

    public async execute(input: { giveawayId: number; guildId?: string | null }): Promise<FinishGiveawayResult | null> {
        const giveaway = await this.giveaways.getById(input.giveawayId, input.guildId ?? null);
        if (!giveaway || giveaway.ended) return null;
        const winnerIds = drawWinners(giveaway.entries, giveaway.winnerCount, this.random);
        await this.giveaways.finish(giveaway.id, winnerIds);
        return { giveaway, winnerIds };
    }
}

export type RerollGiveawayResult =
    | { success: true; giveaway: GiveawayData; winnerIds: string[] }
    | { success: false; reason: 'not_found' | 'not_ended' | 'no_participants' };

export class RerollGiveawayUseCase implements UseCase<
    { giveawayId: number; exclude?: string[]; guildId?: string | null },
    RerollGiveawayResult
> {
    private readonly giveaways: GiveawayRepository;
    private readonly random: () => number;

    public constructor(giveaways: GiveawayRepository, random: () => number = Math.random) {
        this.giveaways = giveaways;
        this.random = random;
    }

    public async execute(input: {
        giveawayId: number;
        exclude?: string[];
        guildId?: string | null;
    }): Promise<RerollGiveawayResult> {
        const giveaway = await this.giveaways.getById(input.giveawayId, input.guildId ?? null);
        if (!giveaway) return { success: false, reason: 'not_found' };
        if (!giveaway.ended) return { success: false, reason: 'not_ended' };
        const excluded = new Set(input.exclude ?? []);
        const participants = giveaway.entries.filter((id) => !excluded.has(id));
        if (participants.length === 0) return { success: false, reason: 'no_participants' };
        const winnerIds = drawWinners(participants, giveaway.winnerCount, this.random);
        await this.giveaways.setWinners(giveaway.id, winnerIds);
        return { success: true, giveaway, winnerIds };
    }
}

export interface ExpiredSweepResult {
    processed: number;
    failed: Array<{ id: number; error: string }>;
}

export class FinishExpiredGiveawaysUseCase implements UseCase<{ guildIds?: string[] }, ExpiredSweepResult> {
    private readonly giveaways: GiveawayRepository;
    private readonly finish: FinishGiveawayUseCase;

    public constructor(giveaways: GiveawayRepository, finish: FinishGiveawayUseCase) {
        this.giveaways = giveaways;
        this.finish = finish;
    }

    public async execute(input: { guildIds?: string[] }): Promise<ExpiredSweepResult> {
        const expired = await this.giveaways.getExpired(25, input.guildIds);
        const failed: Array<{ id: number; error: string }> = [];
        let processed = 0;
        for (const giveaway of expired) {
            try {
                await this.finish.execute({ giveawayId: giveaway.id });
                processed += 1;
            } catch (error) {
                failed.push({ id: giveaway.id, error: error instanceof Error ? error.message : String(error) });
            }
        }
        return { processed, failed };
    }
}

export class SetPanelMessageUseCase implements UseCase<{ giveawayId: number; messageId: string }, void> {
    private readonly giveaways: GiveawayRepository;

    public constructor(giveaways: GiveawayRepository) {
        this.giveaways = giveaways;
    }

    public async execute(input: { giveawayId: number; messageId: string }): Promise<void> {
        await this.giveaways.setMessageId(input.giveawayId, input.messageId);
    }
}

export class GiveawayFinder {
    private readonly giveaways: GiveawayRepository;

    public constructor(giveaways: GiveawayRepository) {
        this.giveaways = giveaways;
    }

    public getActive(guildId: string): Promise<GiveawaySummary[]> {
        return this.giveaways.getActive(guildId);
    }

    public getRecentEnded(guildId: string, limit = 10): Promise<GiveawaySummary[]> {
        return this.giveaways.getRecentEnded(guildId, limit);
    }
}
