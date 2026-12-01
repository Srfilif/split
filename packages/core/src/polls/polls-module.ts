/**
 * Raíz de composición del contexto de encuestas.
 */
import type { PrismaClient } from '@prisma/client';
import { CastVoteUseCase, ClosePollUseCase, CreatePollUseCase, PollFinder } from './application/poll-use-cases.js';
import { PrismaPollRepository } from './infrastructure/persistence/prisma-poll-repository.js';

export function createPollsModule(deps: { prisma: PrismaClient }) {
    const polls = new PrismaPollRepository(deps.prisma);
    return {
        create: new CreatePollUseCase(polls),
        vote: new CastVoteUseCase(polls),
        close: new ClosePollUseCase(polls),
        finder: new PollFinder(polls),
        polls,
    };
}

export type PollsModule = ReturnType<typeof createPollsModule>;
