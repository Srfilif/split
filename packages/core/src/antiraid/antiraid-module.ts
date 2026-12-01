/**
 * Raíz de composición del contexto antiraid. El detector vive en memoria dentro del módulo.
 */
import type { PrismaClient } from '@prisma/client';
import type { IClock } from '../shared/application/ports.js';
import { SystemClock } from '../shared/infrastructure/clock.js';
import { AntiRaidFinder, ConfigureAntiRaidUseCase, HandleMemberJoinUseCase } from './application/antiraid-use-cases.js';
import { JoinTracker } from './domain/antiraid.js';
import { PrismaAntiRaidRepository } from './infrastructure/persistence/prisma-antiraid-repository.js';

export function createAntiRaidModule(deps: { prisma: PrismaClient; clock?: IClock }) {
    const repo = new PrismaAntiRaidRepository(deps.prisma);
    const tracker = new JoinTracker();
    const clock = deps.clock ?? new SystemClock();
    return {
        configure: new ConfigureAntiRaidUseCase(repo, tracker),
        handleJoin: new HandleMemberJoinUseCase(repo, tracker, clock),
        finder: new AntiRaidFinder(repo),
        repo,
    };
}

export type AntiRaidModule = ReturnType<typeof createAntiRaidModule>;
