/**
 * Raíz de composición del contexto de niveles.
 */
import type { PrismaClient } from '@prisma/client';
import type { IClock } from '../shared/application/ports.js';
import { SystemClock } from '../shared/infrastructure/clock.js';
import { PrismaLevelsSettingsStore } from '../settings/levels.store.js';
import { AwardXpUseCase } from './application/award-xp.js';
import { GrantXpUseCase, LevelFinder, ResetProgressUseCase } from './application/level-admin.js';
import { MemoryXpCooldownStore } from './infrastructure/cooldowns/memory-cooldown-store.js';
import { PrismaUserLevelsRepository } from './infrastructure/persistence/prisma-user-levels-repository.js';

export interface LevelsModuleDeps {
    prisma: PrismaClient;
    clock?: IClock;
}

export function createLevelsModule(deps: LevelsModuleDeps) {
    const clock = deps.clock ?? new SystemClock();
    const users = new PrismaUserLevelsRepository(deps.prisma);
    const settings = new PrismaLevelsSettingsStore(deps.prisma);
    const cooldowns = new MemoryXpCooldownStore();

    return {
        awardXp: new AwardXpUseCase(settings, users, cooldowns, clock),
        grantXp: new GrantXpUseCase(users),
        resetProgress: new ResetProgressUseCase(users),
        finder: new LevelFinder(users),
        users,
        settings,
        cooldowns,
    };
}

export type LevelsModule = ReturnType<typeof createLevelsModule>;
