import type { UseCase } from '../../shared/application/use-case.js';
import type { IClock } from '../../shared/application/ports.js';
import type { ReminderData, ReminderRepository } from '../domain/ports.js';
import {
    MAX_PENDING_PER_USER,
    computeDueAt,
    validateReminder,
    type ReminderValidationError,
} from '../domain/reminder.js';

export type ReminderError = ReminderValidationError | 'LIMIT_REACHED' | 'NOT_FOUND';
export type ReminderResult<T> = { ok: true; value: T } | { ok: false; error: ReminderError };

export interface CreateReminderInput {
    userId: string;
    guildId: string | null;
    channelId: string;
    delaySeconds: number;
    message: string;
}

export class CreateReminderUseCase implements UseCase<CreateReminderInput, ReminderResult<ReminderData>> {
    private readonly reminders: ReminderRepository;
    private readonly clock: IClock;

    public constructor(reminders: ReminderRepository, clock: IClock) {
        this.reminders = reminders;
        this.clock = clock;
    }

    public async execute(input: CreateReminderInput): Promise<ReminderResult<ReminderData>> {
        const checked = validateReminder({ delaySeconds: input.delaySeconds, message: input.message });
        if (!checked.ok) return checked;
        if ((await this.reminders.countPending(input.userId)) >= MAX_PENDING_PER_USER) {
            return { ok: false, error: 'LIMIT_REACHED' };
        }
        const created = await this.reminders.create({
            userId: input.userId,
            guildId: input.guildId,
            channelId: input.channelId,
            message: checked.message,
            dueAt: computeDueAt(this.clock.now(), input.delaySeconds),
        });
        return { ok: true, value: created };
    }
}

export class CancelReminderUseCase implements UseCase<{ userId: string; reminderId: number }, ReminderResult<true>> {
    private readonly reminders: ReminderRepository;

    public constructor(reminders: ReminderRepository) {
        this.reminders = reminders;
    }

    public async execute(input: { userId: string; reminderId: number }): Promise<ReminderResult<true>> {
        return (await this.reminders.cancel(input.userId, input.reminderId))
            ? { ok: true, value: true }
            : { ok: false, error: 'NOT_FOUND' };
    }
}

/** Reclama los recordatorios vencidos para que el adaptador los entregue. */
export class ClaimDueRemindersUseCase implements UseCase<{ limit?: number }, ReminderData[]> {
    private readonly reminders: ReminderRepository;
    private readonly clock: IClock;

    public constructor(reminders: ReminderRepository, clock: IClock) {
        this.reminders = reminders;
        this.clock = clock;
    }

    public execute(input: { limit?: number }): Promise<ReminderData[]> {
        return this.reminders.claimDue(this.clock.now(), input.limit ?? 50);
    }
}

export class ReminderFinder {
    private readonly reminders: ReminderRepository;

    public constructor(reminders: ReminderRepository) {
        this.reminders = reminders;
    }

    public list(userId: string): Promise<ReminderData[]> {
        return this.reminders.listPending(userId);
    }
}
