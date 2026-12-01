/**
 * Raíz de composición del contexto de giveaways.
 */
import type { PrismaClient } from '@prisma/client';
import type { IClock } from '../shared/application/ports.js';
import { SystemClock } from '../shared/infrastructure/clock.js';
import {
    EnterGiveawayUseCase,
    FinishExpiredGiveawaysUseCase,
    FinishGiveawayUseCase,
    GiveawayFinder,
    RerollGiveawayUseCase,
    SetPanelMessageUseCase,
    StartGiveawayUseCase,
} from './application/giveaway-commands.js';
import { PrismaGiveawayRepository } from './infrastructure/persistence/prisma-giveaway-repository.js';

export interface GiveawaysModuleDeps {
    prisma: PrismaClient;
    clock?: IClock;
    random?: () => number;
}

export function createGiveawaysModule(deps: GiveawaysModuleDeps) {
    const clock = deps.clock ?? new SystemClock();
    const random = deps.random ?? Math.random;
    const giveaways = new PrismaGiveawayRepository(deps.prisma);
    const finish = new FinishGiveawayUseCase(giveaways, random);

    return {
        start: new StartGiveawayUseCase(giveaways, clock),
        enter: new EnterGiveawayUseCase(giveaways),
        finish,
        reroll: new RerollGiveawayUseCase(giveaways, random),
        finishExpired: new FinishExpiredGiveawaysUseCase(giveaways, finish),
        setPanelMessage: new SetPanelMessageUseCase(giveaways),
        finder: new GiveawayFinder(giveaways),
        giveaways,
    };
}

export type GiveawaysModule = ReturnType<typeof createGiveawaysModule>;
