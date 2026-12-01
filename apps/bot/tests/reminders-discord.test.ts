import './setup-env.js';
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ClaimDueRemindersUseCase, CreateReminderUseCase } from '@split/core';
import type { NewReminder, ReminderData, ReminderRepository } from '@split/core';
import reminderService from '../src/services/reminderService.js';

/* eslint-disable @typescript-eslint/no-explicit-any */

class MemoryReminders implements ReminderRepository {
    public rows: Array<ReminderData & { delivered: boolean }> = [];
    public async create(data: NewReminder) {
        const row = { id: this.rows.length + 1, delivered: false, ...data };
        this.rows.push(row);
        return row;
    }
    public async countPending() {
        return 0;
    }
    public async listPending() {
        return [];
    }
    public async cancel() {
        return false;
    }
    public async claimDue(now: Date, limit: number) {
        const due = this.rows.filter((r) => !r.delivered && r.dueAt <= now).slice(0, limit);
        due.forEach((r) => (r.delivered = true));
        return due;
    }
}

async function setup() {
    const repo = new MemoryReminders();
    let now = new Date('2026-01-01T00:00:00Z');
    const clock = { now: () => now };
    await new CreateReminderUseCase(repo, clock).execute({ userId: 'u1', guildId: 'g1', channelId: 'c1', delaySeconds: 60, message: 'tomar agua' });
    now = new Date('2026-01-01T00:05:00Z');
    reminderService.useModule({ claimDue: new ClaimDueRemindersUseCase(repo, clock) } as any);
}

describe('recordatorios (entrega en Discord)', () => {
    afterEach(() => reminderService.useModule(null));

    test('entrega por DM sin menciones masivas y no repite', async () => {
        await setup();
        const dms: any[] = [];
        const client = {
            users: { fetch: async () => ({ send: async (p: any) => dms.push(p) }) },
            channels: { fetch: async () => null },
        };
        assert.equal(await reminderService.sweep(client as any), 1);
        assert.match(dms[0].content, /tomar agua/);
        assert.deepEqual(dms[0].allowedMentions, { parse: [], users: ['u1'] });
        assert.equal(await reminderService.sweep(client as any), 0);
    });

    test('si los DM están cerrados avisa en el canal original', async () => {
        await setup();
        const sent: any[] = [];
        const client = {
            users: { fetch: async () => ({ send: async () => { throw new Error('Cannot send messages to this user'); } }) },
            channels: { fetch: async () => ({ isTextBased: () => true, send: async (p: any) => sent.push(p) }) },
        };
        assert.equal(await reminderService.sweep(client as any), 1);
        assert.match(sent[0].content, /tomar agua/);
    });

    test('si no hay forma de entregar devuelve 0 sin lanzar', async () => {
        await setup();
        const client = {
            users: { fetch: async () => { throw new Error('unknown user'); } },
            channels: { fetch: async () => null },
        };
        assert.equal(await reminderService.sweep(client as any), 0);
    });
});
