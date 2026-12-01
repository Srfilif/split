/**
 * Raíz de composición del contexto de recordatorios.
 */
import type { PrismaClient } from '@prisma/client';
import type { IClock } from '../shared/application/ports.js';
import { SystemClock } from '../shared/infrastructure/clock.js';
import {
    CancelReminderUseCase,
    ClaimDueRemindersUseCase,
    CreateReminderUseCase,
    ReminderFinder,
} from './application/reminder-use-cases.js';
import { PrismaReminderRepository } from './infrastructure/persistence/prisma-reminder-repository.js';

export function createRemindersModule(deps: { prisma: PrismaClient; clock?: IClock }) {
    const clock = deps.clock ?? new SystemClock();
    const reminders = new PrismaReminderRepository(deps.prisma);
    return {
        create: new CreateReminderUseCase(reminders, clock),
        cancel: new CancelReminderUseCase(reminders),
        claimDue: new ClaimDueRemindersUseCase(reminders, clock),
        finder: new ReminderFinder(reminders),
        reminders,
    };
}

export type RemindersModule = ReturnType<typeof createRemindersModule>;
