/**
 * Raíz de composición del contexto de economía.
 */
import type { PrismaClient } from '@prisma/client';
import type { IClock } from '../shared/application/ports.js';
import { SystemClock } from '../shared/infrastructure/clock.js';
import { PrismaEconomySettingsStore } from '../settings/economy.store.js';
import {
    AdminAdjustUseCase,
    AdminResetUseCase,
    BankMoveUseCase,
    ClaimDailyUseCase,
    PayUseCase,
    PurchaseItemUseCase,
    WorkUseCase,
} from './application/economy-commands.js';
import { EconomyFinder } from './application/economy-queries.js';
import { PrismaEconomyShopRepository } from './infrastructure/persistence/prisma-economy-shop-repository.js';
import {
    PrismaEconomyTransactionLog,
    PrismaEconomyUserRepository,
} from './infrastructure/persistence/prisma-economy-user-repository.js';

export interface EconomyModuleDeps {
    prisma: PrismaClient;
    clock?: IClock;
    random?: () => number;
}

export function createEconomyModule(deps: EconomyModuleDeps) {
    const clock = deps.clock ?? new SystemClock();
    const random = deps.random ?? Math.random;
    const users = new PrismaEconomyUserRepository(deps.prisma);
    const shop = new PrismaEconomyShopRepository(deps.prisma);
    const settings = new PrismaEconomySettingsStore(deps.prisma);
    const txlog = new PrismaEconomyTransactionLog(deps.prisma);

    return {
        claimDaily: new ClaimDailyUseCase(users, settings, txlog, clock),
        work: new WorkUseCase(users, settings, txlog, clock, random),
        pay: new PayUseCase(users, settings, txlog),
        bankMove: new BankMoveUseCase(users, txlog),
        purchase: new PurchaseItemUseCase(shop, settings, txlog),
        adminAdjust: new AdminAdjustUseCase(users, settings, txlog),
        adminReset: new AdminResetUseCase(users),
        finder: new EconomyFinder(users, settings),
        users,
        settings,
        shop,
        txlog,
    };
}

export type EconomyModule = ReturnType<typeof createEconomyModule>;
