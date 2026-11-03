/**
 * Raíz de composición: el único lugar que cablea puertos con adaptadores.
 * Ningún otro módulo construye repositorios ni casos de uso.
 */
import type { Client } from 'discord.js';
import type { PrismaClient } from '@prisma/client';
import { getPrismaClient } from './shared/infrastructure/prisma.js';
import { LoggerAdapter } from './shared/infrastructure/logger-adapter.js';
import { SystemClock } from './shared/infrastructure/clock.js';
import { WarnUserUseCase } from './modules/moderation/application/warn-user.js';
import {
    ClearWarningsUseCase,
    RemoveWarningUseCase,
    WarningFinder,
} from './modules/moderation/application/warnings.js';
import { RecordCaseUseCase } from './modules/moderation/application/record-case.js';
import {
    ModerationCaseFinder,
    ModerationConfigFinder,
} from './modules/moderation/application/moderation-queries.js';
import { UpdateModerationConfigUseCase } from './modules/moderation/application/moderation-config.js';
import {
    CancelTempBanUseCase,
    ProcessExpiredTempBansUseCase,
    ScheduleTempBanUseCase,
} from './modules/moderation/application/temp-ban.js';
import { PrismaModerationCaseRepository } from './modules/moderation/infrastructure/persistence/prisma-moderation-case-repository.js';
import { PrismaWarningRepository } from './modules/moderation/infrastructure/persistence/prisma-warning-repository.js';
import { PrismaModerationConfigRepository } from './modules/moderation/infrastructure/persistence/prisma-moderation-config-repository.js';
import { PrismaTempBanRepository } from './modules/moderation/infrastructure/persistence/prisma-temp-ban-repository.js';
import { DiscordModerationGateway } from './modules/moderation/infrastructure/discord/discord-moderation-gateway.js';

export function createModerationModule(prisma: PrismaClient): {
    warnUser: WarnUserUseCase;
    removeWarning: RemoveWarningUseCase;
    clearWarnings: ClearWarningsUseCase;
    recordCase: RecordCaseUseCase;
    caseFinder: ModerationCaseFinder;
    warningFinder: WarningFinder;
    configFinder: ModerationConfigFinder;
    updateConfig: UpdateModerationConfigUseCase;
    scheduleTempBan: ScheduleTempBanUseCase;
    cancelTempBan: CancelTempBanUseCase;
    createExpiredTempBanProcessor: (client: Client, botUserId: string) => ProcessExpiredTempBansUseCase;
} {
    const logger = new LoggerAdapter();
    const cases = new PrismaModerationCaseRepository(prisma, logger);
    const warnings = new PrismaWarningRepository(prisma);
    const configs = new PrismaModerationConfigRepository(prisma);
    const tempBans = new PrismaTempBanRepository(prisma);
    const recordCase = new RecordCaseUseCase(cases, logger);

    return {
        warnUser: new WarnUserUseCase(cases, warnings, configs, logger),
        removeWarning: new RemoveWarningUseCase(cases, warnings, logger),
        clearWarnings: new ClearWarningsUseCase(warnings, logger),
        recordCase,
        caseFinder: new ModerationCaseFinder(cases),
        warningFinder: new WarningFinder(warnings),
        configFinder: new ModerationConfigFinder(configs),
        updateConfig: new UpdateModerationConfigUseCase(configs),
        scheduleTempBan: new ScheduleTempBanUseCase(tempBans),
        cancelTempBan: new CancelTempBanUseCase(tempBans),
        createExpiredTempBanProcessor: (client: Client, botUserId: string) =>
            new ProcessExpiredTempBansUseCase(
                tempBans,
                recordCase,
                new DiscordModerationGateway(client, logger),
                new SystemClock(),
                logger,
                botUserId,
            ),
    };
}

export type ModerationModule = ReturnType<typeof createModerationModule>;

let cached: { prisma: PrismaClient; module: ModerationModule } | null = null;

/**
 * Atajo para las fachadas JS: módulo cableado con el Prisma del proceso.
 * (Los tests construyen el suyo con dobles de los puertos.)
 */
export function moderation(): ModerationModule {
    const prisma = getPrismaClient();
    if (!cached || cached.prisma !== prisma) {
        cached = { prisma, module: createModerationModule(prisma) };
    }
    return cached.module;
}
