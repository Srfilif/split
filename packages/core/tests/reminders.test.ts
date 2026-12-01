import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { NewReminder, ReminderData, ReminderRepository } from '../src/reminders/domain/ports.js';
import {
    MAX_DELAY_SECONDS,
    MAX_PENDING_PER_USER,
    computeDueAt,
    validateReminder,
} from '../src/reminders/domain/reminder.js';
import {
    CancelReminderUseCase,
    ClaimDueRemindersUseCase,
    CreateReminderUseCase,
} from '../src/reminders/application/reminder-use-cases.js';

class MemoryReminders implements ReminderRepository {
    public rows: Array<ReminderData & { delivered: boolean }> = [];
    private seq = 0;
    public async create(data: NewReminder): Promise<ReminderData> {
        const row = { id: ++this.seq, delivered: false, ...data };
        this.rows.push(row);
        return row;
    }
    public async countPending(userId: string): Promise<number> {
        return this.rows.filter((r) => r.userId === userId && !r.delivered).length;
    }
    public async listPending(userId: string): Promise<ReminderData[]> {
        return this.rows.filter((r) => r.userId === userId && !r.delivered);
    }
    public async cancel(userId: string, reminderId: number): Promise<boolean> {
        const before = this.rows.length;
        this.rows = this.rows.filter((r) => !(r.id === reminderId && r.userId === userId && !r.delivered));
        return this.rows.length < before;
    }
    public async claimDue(now: Date, limit: number): Promise<ReminderData[]> {
        const due = this.rows.filter((r) => !r.delivered && r.dueAt <= now).slice(0, limit);
        due.forEach((r) => (r.delivered = true));
        return due;
    }
}

const NOW = new Date('2026-01-01T00:00:00Z');
const clock = { now: () => NOW };
const base = { userId: 'u1', guildId: 'g1', channelId: 'c1' };

describe('reglas de recordatorios', () => {
    test('validateReminder acota tiempo y mensaje', () => {
        assert.deepEqual(validateReminder({ delaySeconds: 60, message: '  beber agua ' }), { ok: true, message: 'beber agua' });
        assert.deepEqual(validateReminder({ delaySeconds: 1, message: 'x' }), { ok: false, error: 'INVALID_DELAY' });
        assert.deepEqual(validateReminder({ delaySeconds: MAX_DELAY_SECONDS + 1, message: 'x' }), { ok: false, error: 'INVALID_DELAY' });
        assert.deepEqual(validateReminder({ delaySeconds: NaN, message: 'x' }), { ok: false, error: 'INVALID_DELAY' });
        assert.deepEqual(validateReminder({ delaySeconds: 60, message: '   ' }), { ok: false, error: 'INVALID_MESSAGE' });
        assert.deepEqual(validateReminder({ delaySeconds: 60, message: 'x'.repeat(501) }), { ok: false, error: 'INVALID_MESSAGE' });
    });

    test('computeDueAt suma segundos', () => {
        assert.equal(computeDueAt(NOW, 90).toISOString(), '2026-01-01T00:01:30.000Z');
    });
});

describe('casos de uso de recordatorios', () => {
    test('crear calcula dueAt y respeta el límite por usuario', async () => {
        const repo = new MemoryReminders();
        const create = new CreateReminderUseCase(repo, clock);
        const first = await create.execute({ ...base, delaySeconds: 3600, message: 'reunión' });
        assert.ok(first.ok);
        assert.equal(first.value.dueAt.toISOString(), '2026-01-01T01:00:00.000Z');
        for (let i = 1; i < MAX_PENDING_PER_USER; i++) await create.execute({ ...base, delaySeconds: 60, message: `r${i}` });
        assert.deepEqual(await create.execute({ ...base, delaySeconds: 60, message: 'uno más' }), { ok: false, error: 'LIMIT_REACHED' });
        assert.equal((await create.execute({ ...base, userId: 'otro', delaySeconds: 60, message: 'ok' })).ok, true);
    });

    test('cancelar solo funciona con los recordatorios propios', async () => {
        const repo = new MemoryReminders();
        const created = await new CreateReminderUseCase(repo, clock).execute({ ...base, delaySeconds: 60, message: 'x' });
        assert.ok(created.ok);
        const cancel = new CancelReminderUseCase(repo);
        assert.deepEqual(await cancel.execute({ userId: 'intruso', reminderId: created.value.id }), { ok: false, error: 'NOT_FOUND' });
        assert.deepEqual(await cancel.execute({ userId: 'u1', reminderId: created.value.id }), { ok: true, value: true });
    });

    test('reclamar entrega los vencidos una sola vez', async () => {
        const repo = new MemoryReminders();
        let current = NOW;
        const create = new CreateReminderUseCase(repo, { now: () => current });
        await create.execute({ ...base, delaySeconds: 60, message: 'pronto' });
        await create.execute({ ...base, delaySeconds: 7200, message: 'tarde' });
        current = new Date(NOW.getTime() + 3600 * 1000);
        const claim = new ClaimDueRemindersUseCase(repo, { now: () => current });
        assert.deepEqual((await claim.execute({})).map((r) => r.message), ['pronto']);
        assert.deepEqual(await claim.execute({}), []);
    });
});
