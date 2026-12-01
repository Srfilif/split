import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { SUGGESTION_MIN_LENGTH, canReviewSuggestion, suggestionStatusLabel } from '../src/suggestions/domain/suggestion.js';
import type { SuggestionData, SuggestionRepository } from '../src/suggestions/domain/ports.js';
import {
    ReviewSuggestionUseCase,
    SetSuggestionMessageUseCase,
    SubmitSuggestionUseCase,
    VoteSuggestionUseCase,
} from '../src/suggestions/application/suggestion-commands.js';
import type { SuggestionSettingsData, SuggestionSettingsStore } from '../src/settings/suggestions.store.js';

const SETTINGS: SuggestionSettingsData = {
    enabled: true, channelId: 'c1', logChannelId: null, staffRoleId: null, autoApprove: true,
};

function row(overrides: Partial<SuggestionData> = {}): SuggestionData {
    return {
        id: 1, guildId: 'g1', settingsId: 1, number: 3, userId: 'u1', content: 'Más emojis',
        status: 'PENDING', messageId: null, reviewedBy: null, reviewNote: null,
        reviewedAt: null, createdAt: new Date(0), updatedAt: new Date(0),
        ...overrides,
    };
}

class FakeSuggestions implements SuggestionRepository {
    public readonly rows = new Map<number, SuggestionData>();
    public readonly votes = new Map<string, boolean>();
    public countCalls = 0;
    private nextId = 1;

    public async nextNumber(): Promise<number> {
        return 7;
    }

    public async createSuggestion(data: { guildId: string; number: number; userId: string; content: string }): Promise<SuggestionData> {
        const created = row({ ...data, id: this.nextId, settingsId: 1 });
        this.nextId += 1;
        this.rows.set(created.id, created);
        return { ...created };
    }

    public async getById(id: number): Promise<SuggestionData | null> {
        const found = this.rows.get(id);
        return found ? { ...found } : null;
    }

    public async setMessageId(id: number, messageId: string): Promise<void> {
        const found = this.rows.get(id);
        if (found) found.messageId = messageId;
    }

    public async review(id: number, status: 'APPROVED' | 'REJECTED', reviewedBy: string, reviewNote: string | null): Promise<SuggestionData> {
        const found = this.rows.get(id);
        if (!found) throw new Error('missing');
        found.status = status;
        found.reviewedBy = reviewedBy;
        found.reviewNote = reviewNote;
        return { ...found };
    }

    public async upsertVote(suggestionId: number, userId: string, up: boolean): Promise<{ changed: boolean; flipped: boolean }> {
        const key = `${suggestionId}:${userId}`;
        const previous = this.votes.get(key);
        if (previous === up) return { changed: false, flipped: false };
        this.votes.set(key, up);
        return { changed: true, flipped: previous !== undefined };
    }

    public async countVotes(suggestionId: number): Promise<{ up: number; down: number }> {
        this.countCalls += 1;
        let up = 0;
        let down = 0;
        for (const [key, value] of this.votes) {
            if (key.startsWith(`${suggestionId}:`)) {
                if (value) up += 1;
                else down += 1;
            }
        }
        return { up, down };
    }

    public async listByStatus(guildId: string, status: string, limit: number): Promise<SuggestionData[]> {
        return [...this.rows.values()].filter((entry) => entry.guildId === guildId && entry.status === status).slice(0, limit);
    }
}

class FakeSettings implements SuggestionSettingsStore {
    public settings: SuggestionSettingsData = { ...SETTINGS };

    public async getSettings(): Promise<SuggestionSettingsData> {
        return { ...this.settings };
    }

    public async updateSettings(): Promise<void> {}

    public async countByStatus(): Promise<{ PENDING: number; APPROVED: number; REJECTED: number }> {
        return { PENDING: 0, APPROVED: 0, REJECTED: 0 };
    }
}

describe('suggestion rules', () => {
    test('statusLabel y canReviewSuggestion', () => {
        assert.equal(suggestionStatusLabel('PENDING'), '🟡 Pendiente de revisión');
        assert.equal(suggestionStatusLabel('APPROVED'), '🟢 Aprobada');
        assert.equal(suggestionStatusLabel('REJECTED'), '🔴 Rechazada');
        assert.equal(suggestionStatusLabel('OTRO'), 'OTRO');
        assert.equal(canReviewSuggestion({ hasManageGuild: true, staffRoleId: null, memberRoleIds: [] }), true);
        assert.equal(canReviewSuggestion({ hasManageGuild: false, staffRoleId: 'r1', memberRoleIds: ['r1'] }), true);
        assert.equal(canReviewSuggestion({ hasManageGuild: false, staffRoleId: 'r1', memberRoleIds: ['r2'] }), false);
        assert.equal(canReviewSuggestion({ hasManageGuild: false, staffRoleId: null, memberRoleIds: null }), false);
        assert.equal(SUGGESTION_MIN_LENGTH, 10);
    });
});

describe('SubmitSuggestionUseCase', () => {
    test('gates y creación con número', async () => {
        const repo = new FakeSuggestions();
        const settings = new FakeSettings();
        const useCase = new SubmitSuggestionUseCase(repo, settings);
        settings.settings.enabled = false;
        assert.deepEqual(
            await useCase.execute({ guildId: 'g1', userId: 'u1', contentRaw: 'contenido suficiente aquí' }),
            { submitted: false, error: 'DISABLED' },
        );
        settings.settings.enabled = true;
        settings.settings.channelId = null;
        assert.deepEqual(
            await useCase.execute({ guildId: 'g1', userId: 'u1', contentRaw: 'contenido suficiente aquí' }),
            { submitted: false, error: 'NO_CHANNEL' },
        );
        settings.settings.channelId = 'c1';
        assert.deepEqual(
            await useCase.execute({ guildId: 'g1', userId: 'u1', contentRaw: 'corto' }),
            { submitted: false, error: 'TOO_SHORT' },
        );
        const ok = await useCase.execute({ guildId: 'g1', userId: 'u1', contentRaw: '  contenido suficiente aquí  ' });
        if (!ok.submitted) throw new Error('debió crear');
        assert.equal(ok.suggestion.number, 7);
        assert.equal(ok.suggestion.content, 'contenido suficiente aquí');
        assert.equal(ok.autoApprove, true);
        assert.equal(ok.channelId, 'c1');
    });
});

describe('ReviewSuggestionUseCase', () => {
    test('revisada, permisos y ambas decisiones', async () => {
        const repo = new FakeSuggestions();
        repo.rows.set(1, row({ id: 1 }));
        repo.rows.set(2, row({ id: 2, status: 'APPROVED' }));
        const useCase = new ReviewSuggestionUseCase(repo);
        assert.deepEqual(
            await useCase.execute({ id: 9, reviewerId: 'm1', approved: true, canReview: true }),
            { reviewed: false, error: 'ALREADY_REVIEWED' },
        );
        assert.deepEqual(
            await useCase.execute({ id: 2, reviewerId: 'm1', approved: true, canReview: true }),
            { reviewed: false, error: 'ALREADY_REVIEWED' },
        );
        assert.deepEqual(
            await useCase.execute({ id: 1, reviewerId: 'm1', approved: true, canReview: false }),
            { reviewed: false, error: 'FORBIDDEN' },
        );
        const approved = await useCase.execute({ id: 1, reviewerId: 'm1', approved: true, canReview: true });
        if (!approved.reviewed) throw new Error('debió aprobar');
        assert.equal(approved.suggestion.status, 'APPROVED');
        assert.equal(approved.suggestion.reviewedBy, 'm1');
    });
});

describe('VoteSuggestionUseCase', () => {
    test('solo aprobadas; duplicado no cuenta; flip sí', async () => {
        const repo = new FakeSuggestions();
        repo.rows.set(1, row({ id: 1, status: 'APPROVED' }));
        repo.rows.set(2, row({ id: 2, status: 'PENDING' }));
        const useCase = new VoteSuggestionUseCase(repo);
        assert.deepEqual(await useCase.execute({ id: 9, userId: 'u1', up: true }), { voted: false, error: 'NOT_VOTABLE' });
        assert.deepEqual(await useCase.execute({ id: 2, userId: 'u1', up: true }), { voted: false, error: 'NOT_VOTABLE' });
        const first = await useCase.execute({ id: 1, userId: 'u1', up: true });
        if (!first.voted || !first.changed) throw new Error('debió votar');
        assert.deepEqual(first.counts, { up: 1, down: 0 });
        assert.equal(first.flipped, false);
        const callsAfterFirst = repo.countCalls;
        const dup = await useCase.execute({ id: 1, userId: 'u1', up: true });
        assert.deepEqual(dup, { voted: true, changed: false });
        assert.equal(repo.countCalls, callsAfterFirst);
        const flipped = await useCase.execute({ id: 1, userId: 'u1', up: false });
        if (!flipped.voted || !flipped.changed) throw new Error('debió voltear');
        assert.equal(flipped.flipped, true);
        assert.deepEqual(flipped.counts, { up: 0, down: 1 });
    });
});

describe('SetSuggestionMessageUseCase', () => {
    test('delega al repo', async () => {
        const repo = new FakeSuggestions();
        repo.rows.set(1, row({ id: 1 }));
        const useCase = new SetSuggestionMessageUseCase(repo);
        await useCase.execute({ id: 1, messageId: 'm9' });
        assert.equal(repo.rows.get(1)?.messageId, 'm9');
    });
});
