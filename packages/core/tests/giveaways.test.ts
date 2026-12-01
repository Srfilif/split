import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { drawWinners } from '../src/giveaways/domain/giveaway.js';
import type {
    GiveawayData,
    GiveawayRepository,
    GiveawaySummary,
    NewGiveawayData,
} from '../src/giveaways/domain/ports.js';
import {
    EnterGiveawayUseCase,
    FinishExpiredGiveawaysUseCase,
    FinishGiveawayUseCase,
    RerollGiveawayUseCase,
    SetPanelMessageUseCase,
    StartGiveawayUseCase,
} from '../src/giveaways/application/giveaway-commands.js';

function summary(overrides: Partial<GiveawaySummary> = {}): GiveawaySummary {
    return {
        id: 1,
        guildId: 'g1',
        channelId: 'c1',
        messageId: 'm1',
        prize: 'Nitro',
        winnerCount: 1,
        hostId: 'h1',
        requiredRoleId: null,
        endsAt: new Date(2000),
        ended: false,
        endedAt: null,
        winners: [],
        ...overrides,
    };
}

class FakeGiveaways implements GiveawayRepository {
    public readonly rows = new Map<number, GiveawayData>();
    public failFinish = false;
    private nextId = 1;

    public seed(row: GiveawayData): void {
        this.rows.set(row.id, row);
        this.nextId = Math.max(this.nextId, row.id + 1);
    }

    public async create(data: NewGiveawayData): Promise<GiveawayData> {
        const created: GiveawayData = { ...data, id: this.nextId, ended: false, endedAt: null, winners: [], entries: [] };
        this.nextId += 1;
        this.rows.set(created.id, created);
        return { ...created };
    }

    public async getById(id: number, guildId?: string | null): Promise<GiveawayData | null> {
        const found = this.rows.get(id);
        if (!found) return null;
        if (guildId && found.guildId !== guildId) return null;
        return { ...found, entries: [...found.entries] };
    }

    public async getActive(guildId: string): Promise<GiveawaySummary[]> {
        return [...this.rows.values()].filter((row) => row.guildId === guildId && !row.ended);
    }

    public async getRecentEnded(guildId: string, limit: number): Promise<GiveawaySummary[]> {
        return [...this.rows.values()].filter((row) => row.guildId === guildId && row.ended).slice(0, limit);
    }

    public async getExpired(_limit?: number, guildIds?: string[]): Promise<GiveawaySummary[]> {
        return [...this.rows.values()].filter(
            (row) => !row.ended && (!guildIds || guildIds.includes(row.guildId)),
        );
    }

    public async addEntry(giveawayId: number, userId: string): Promise<boolean> {
        const row = this.rows.get(giveawayId);
        if (!row || row.entries.includes(userId)) return false;
        row.entries.push(userId);
        return true;
    }

    public async countEntries(giveawayId: number): Promise<number> {
        return this.rows.get(giveawayId)?.entries.length ?? 0;
    }

    public async finish(id: number, winnerIds: string[]): Promise<void> {
        if (this.failFinish) throw new Error('boom');
        const row = this.rows.get(id);
        if (row) {
            row.ended = true;
            row.endedAt = new Date(3000);
            row.winners = [...winnerIds];
        }
    }

    public async setWinners(id: number, winnerIds: string[]): Promise<void> {
        const row = this.rows.get(id);
        if (row) row.winners = [...winnerIds];
    }

    public async setMessageId(id: number, messageId: string): Promise<void> {
        const row = this.rows.get(id);
        if (row) row.messageId = messageId;
    }
}

const CLOCK = { now: () => new Date(1000) };

describe('drawWinners', () => {
    test('únicos, topeados al pool y deterministas con random fijo', () => {
        assert.deepEqual(drawWinners(['a', 'b', 'c'], 2, () => 0), ['a', 'b']);
        assert.deepEqual(drawWinners(['a', 'a', 'b'], 5, () => 0.999), ['b', 'a']);
        assert.deepEqual(drawWinners([], 3, () => 0), []);
        assert.deepEqual(drawWinners(['a'], 1, () => 0.5), ['a']);
    });
});

describe('StartGiveawayUseCase', () => {
    test('valida duración y crea con messageId pendiente', async () => {
        const repo = new FakeGiveaways();
        const useCase = new StartGiveawayUseCase(repo, CLOCK);
        assert.deepEqual(
            await useCase.execute({ guildId: 'g1', channelId: 'c1', prize: 'X', durationSeconds: null, winnerCount: 1, hostId: 'h', requiredRoleId: null }),
            { created: false, error: 'INVALID_DURATION' },
        );
        assert.deepEqual(
            await useCase.execute({ guildId: 'g1', channelId: 'c1', prize: 'X', durationSeconds: 5, winnerCount: 1, hostId: 'h', requiredRoleId: null }),
            { created: false, error: 'OUT_OF_RANGE' },
        );
        const ok = await useCase.execute({ guildId: 'g1', channelId: 'c1', prize: 'X', durationSeconds: 3600, winnerCount: 2, hostId: 'h', requiredRoleId: 'r1' });
        if (!ok.created) throw new Error('debió crear');
        assert.equal(ok.giveaway.messageId, 'pending-1000');
        assert.equal(ok.giveaway.endsAt.getTime(), 1000 + 3600 * 1000);
        assert.equal(ok.giveaway.requiredRoleId, 'r1');
    });
});

describe('EnterGiveawayUseCase', () => {
    test('flujos: ok, duplicado, rol, finalizado', async () => {
        const repo = new FakeGiveaways();
        repo.seed({ ...summary({ id: 1 }), entries: [] });
        repo.seed({ ...summary({ id: 2, ended: true }), entries: [] });
        repo.seed({ ...summary({ id: 3, requiredRoleId: 'r1' }), entries: [] });
        const useCase = new EnterGiveawayUseCase(repo);

        const ok = await useCase.execute({ giveawayId: 1, userId: 'u1', hasRole: () => true });
        assert.deepEqual(ok.ok, true);
        const dup = await useCase.execute({ giveawayId: 1, userId: 'u1', hasRole: () => true });
        assert.deepEqual(dup, { ok: false, error: 'DUPLICATE', prize: 'Nitro' });
        assert.deepEqual(await useCase.execute({ giveawayId: 2, userId: 'u2', hasRole: () => true }), { ok: false, error: 'ENDED' });
        assert.deepEqual(await useCase.execute({ giveawayId: 9, userId: 'u2', hasRole: () => true }), { ok: false, error: 'ENDED' });
        assert.deepEqual(
            await useCase.execute({ giveawayId: 3, userId: 'u2', hasRole: () => false }),
            { ok: false, error: 'MISSING_ROLE', roleId: 'r1' },
        );
    });
});

describe('FinishGiveawayUseCase', () => {
    test('null si falta o terminó; si no sortea y marca', async () => {
        const repo = new FakeGiveaways();
        repo.seed({ ...summary({ id: 1 }), entries: ['a', 'b', 'c'] });
        repo.seed({ ...summary({ id: 2, ended: true }), entries: [] });
        const useCase = new FinishGiveawayUseCase(repo, () => 0);
        assert.equal(await useCase.execute({ giveawayId: 9 }), null);
        assert.equal(await useCase.execute({ giveawayId: 2 }), null);
        const done = await useCase.execute({ giveawayId: 1 });
        if (!done) throw new Error('debió finalizar');
        assert.deepEqual(done.winnerIds, ['a']);
        assert.equal(repo.rows.get(1)?.ended, true);
    });
});

describe('RerollGiveawayUseCase', () => {
    test('uniones honestas y exclusión', async () => {
        const repo = new FakeGiveaways();
        repo.seed({ ...summary({ id: 1, ended: true }), entries: ['a', 'b'] });
        repo.seed({ ...summary({ id: 2 }), entries: ['a'] });
        const useCase = new RerollGiveawayUseCase(repo, () => 0);
        assert.deepEqual(await useCase.execute({ giveawayId: 9 }), { success: false, reason: 'not_found' });
        assert.deepEqual(await useCase.execute({ giveawayId: 2 }), { success: false, reason: 'not_ended' });
        assert.deepEqual(await useCase.execute({ giveawayId: 1, exclude: ['a', 'b'] }), { success: false, reason: 'no_participants' });
        const ok = await useCase.execute({ giveawayId: 1, exclude: ['a'] });
        if (!ok.success) throw new Error('debió sortear');
        assert.deepEqual(ok.winnerIds, ['b']);
    });
});

describe('SetPanelMessageUseCase', () => {
    test('delega el messageId al repo', async () => {
        const repo = new FakeGiveaways();
        repo.seed({ ...summary({ id: 1 }), entries: [] });
        const useCase = new SetPanelMessageUseCase(repo);
        await useCase.execute({ giveawayId: 1, messageId: 'm9' });
        assert.equal(repo.rows.get(1)?.messageId, 'm9');
    });
});

describe('FinishExpiredGiveawaysUseCase', () => {
    test('tolera fallos por item', async () => {
        const repo = new FakeGiveaways();
        repo.seed({ ...summary({ id: 1 }), entries: ['a'] });
        repo.seed({ ...summary({ id: 2 }), entries: ['b'] });
        repo.failFinish = true;
        const finish = new FinishGiveawayUseCase(repo, () => 0);
        const sweep = new FinishExpiredGiveawaysUseCase(repo, finish);
        const result = await sweep.execute({});
        assert.equal(result.processed, 0);
        assert.equal(result.failed.length, 2);
        repo.failFinish = false;
        const retry = await sweep.execute({});
        assert.equal(retry.processed, 2);
        assert.deepEqual(retry.failed, []);
    });

    test('solo procesa los servidores del shard indicado', async () => {
        const repo = new FakeGiveaways();
        repo.seed({ ...summary({ id: 1, guildId: 'g1' }), entries: ['a'] });
        repo.seed({ ...summary({ id: 2, guildId: 'g2' }), entries: ['b'] });
        const sweep = new FinishExpiredGiveawaysUseCase(repo, new FinishGiveawayUseCase(repo, () => 0));
        const result = await sweep.execute({ guildIds: ['g2'] });
        assert.equal(result.processed, 1);
        assert.equal(repo.rows.get(1)?.ended, false);
        assert.equal(repo.rows.get(2)?.ended, true);
    });
});
