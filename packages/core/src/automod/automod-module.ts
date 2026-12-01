/**
 * Raíz de composición del contexto AutoMod.
 */
import type { PrismaClient } from '@prisma/client';
import { PrismaAutomodSettingsStore } from '../settings/automod.store.js';
import { AutomodFinder, ClearStrikesUseCase, RecordStrikeUseCase } from './application/automod-use-cases.js';
import {
    PrismaAutomodStrikeRepository,
    PrismaAutomodWhitelistWordRepository,
} from './infrastructure/persistence/prisma-automod-repositories.js';

export function createAutomodModule(deps: { prisma: PrismaClient }) {
    const strikes = new PrismaAutomodStrikeRepository(deps.prisma);
    const whitelist = new PrismaAutomodWhitelistWordRepository(deps.prisma);
    return {
        recordStrike: new RecordStrikeUseCase(strikes),
        clearStrikes: new ClearStrikesUseCase(strikes),
        finder: new AutomodFinder(strikes, whitelist),
        settings: new PrismaAutomodSettingsStore(deps.prisma),
    };
}

export type AutomodModule = ReturnType<typeof createAutomodModule>;
