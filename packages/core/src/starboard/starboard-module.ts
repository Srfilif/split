/**
 * Raíz de composición del contexto de starboard.
 */
import type { PrismaClient } from '@prisma/client';
import {
    ConfigureStarboardUseCase,
    HandleStarChangeUseCase,
    SetStarboardMessageUseCase,
    StarboardFinder,
} from './application/starboard-use-cases.js';
import { PrismaStarboardRepository } from './infrastructure/persistence/prisma-starboard-repository.js';

export function createStarboardModule(deps: { prisma: PrismaClient }) {
    const repo = new PrismaStarboardRepository(deps.prisma);
    return {
        configure: new ConfigureStarboardUseCase(repo),
        handleChange: new HandleStarChangeUseCase(repo),
        setMessage: new SetStarboardMessageUseCase(repo),
        finder: new StarboardFinder(repo),
        repo,
    };
}

export type StarboardModule = ReturnType<typeof createStarboardModule>;
