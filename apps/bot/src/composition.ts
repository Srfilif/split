/**
 * Raíz de composición del bot: cablea el contexto de moderación (@split/core)
 * con el Prisma legacy, el logger del bot y el gateway de Discord.
 */
import type { Client } from 'discord.js';
import type { PrismaClient } from '@prisma/client';
import {
    PrismaTempBanRepository,
    ProcessExpiredTempBansUseCase,
    SystemClock,
    createModerationModule,
} from '@split/core';
import type { ModerationModule as CoreModerationModule } from '@split/core';
import { getPrismaClient } from './shared/infrastructure/prisma.js';
import { LoggerAdapter } from './shared/infrastructure/logger-adapter.js';
import { DiscordModerationGateway } from './modules/moderation/infrastructure/discord/discord-moderation-gateway.js';

export interface BotModerationModule extends CoreModerationModule {
    createExpiredTempBanProcessor: (client: Client, botUserId: string) => ProcessExpiredTempBansUseCase;
}

export function createBotModerationModule(prisma: PrismaClient): BotModerationModule {
    const logger = new LoggerAdapter();
    const base = createModerationModule({ prisma, logger });
    return {
        ...base,
        createExpiredTempBanProcessor: (client: Client, botUserId: string) =>
            new ProcessExpiredTempBansUseCase(
                // Instancia propia: los repositorios son stateless sobre prisma.
                new PrismaTempBanRepository(prisma),
                base.recordCase,
                new DiscordModerationGateway(client, logger),
                new SystemClock(),
                logger,
                botUserId,
            ),
    };
}

export type ModerationModule = BotModerationModule;

let cached: { prisma: PrismaClient; module: ModerationModule } | null = null;

/**
 * Atajo para las fachadas JS: módulo cableado con el Prisma del proceso.
 * (Los tests construyen el suyo con dobles de los puertos.)
 */
export function moderation(): ModerationModule {
    const prisma = getPrismaClient();
    if (!cached || cached.prisma !== prisma) {
        cached = { prisma, module: createBotModerationModule(prisma) };
    }
    return cached.module;
}
