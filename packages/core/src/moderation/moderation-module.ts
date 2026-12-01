/**
 * Raíz de composición del contexto de moderación: cablea puertos con
 * adaptadores Prisma. Cada app la invoca con su cliente y su logger.
 * (El procesador de tempbans lo completa cada app con su propio gateway.)
 */
import type { PrismaClient } from '@prisma/client';
import type { ILogger } from '../shared/application/ports.js';
import { WarnUserUseCase } from './application/warn-user.js';
import {
    ClearWarningsUseCase,
    RemoveWarningUseCase,
    WarningFinder,
} from './application/warnings.js';
import { RecordCaseUseCase } from './application/record-case.js';
import {
    ModerationCaseFinder,
    ModerationConfigFinder,
} from './application/moderation-queries.js';
import { UpdateModerationConfigUseCase } from './application/moderation-config.js';
import {
    CancelTempBanUseCase,
    ScheduleTempBanUseCase,
} from './application/temp-ban.js';
import { PrismaModerationCaseRepository } from './infrastructure/persistence/prisma-moderation-case-repository.js';
import { PrismaWarningRepository } from './infrastructure/persistence/prisma-warning-repository.js';
import { PrismaModerationConfigRepository } from './infrastructure/persistence/prisma-moderation-config-repository.js';
import { PrismaTempBanRepository } from './infrastructure/persistence/prisma-temp-ban-repository.js';

export interface ModerationModuleDeps {
    prisma: PrismaClient;
    logger: ILogger;
}

export function createModerationModule(deps: ModerationModuleDeps) {
    const { prisma, logger } = deps;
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
    };
}

export type ModerationModule = ReturnType<typeof createModerationModule>;
