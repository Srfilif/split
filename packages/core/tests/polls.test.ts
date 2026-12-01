import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { NewPoll, PollData, PollRepository } from '../src/polls/domain/ports.js';
import {
    MAX_OPTIONS,
    buildPollCustomId,
    parsePollCustomId,
    progressBar,
    tallyVotes,
    validatePollDraft,
} from '../src/polls/domain/poll.js';
import { CastVoteUseCase, ClosePollUseCase, CreatePollUseCase, PollFinder } from '../src/polls/application/poll-use-cases.js';

class MemoryPolls implements PollRepository {
    public rows = new Map<number, PollData>();
    public voteRows = new Map<string, number>();
    private seq = 0;
    public async create(data: NewPoll): Promise<PollData> {
        const poll: PollData = { id: ++this.seq, messageId: null, closed: false, ...data };
        this.rows.set(poll.id, poll);
        return poll;
    }
    public async findById(guildId: string, pollId: number): Promise<PollData | null> {
        const p = this.rows.get(pollId);
        return p && p.guildId === guildId ? { ...p } : null;
    }
    public async setMessageId(pollId: number, messageId: string): Promise<void> {
        const p = this.rows.get(pollId);
        if (p) p.messageId = messageId;
    }
    public async upsertVote(pollId: number, userId: string, optionIndex: number): Promise<void> {
        this.voteRows.set(`${pollId}:${userId}`, optionIndex);
    }
    public async votes(pollId: number): Promise<number[]> {
        return [...this.voteRows].filter(([key]) => key.startsWith(`${pollId}:`)).map(([, v]) => v);
    }
    public async close(guildId: string, pollId: number): Promise<boolean> {
        const p = this.rows.get(pollId);
        if (!p || p.guildId !== guildId || p.closed) return false;
        p.closed = true;
        return true;
    }
}

describe('reglas de encuestas', () => {
    test('validatePollDraft limpia espacios y rechaza duplicados, pocas o demasiadas opciones', () => {
        assert.deepEqual(validatePollDraft({ question: ' ¿Pizza? ', options: [' Sí ', 'No', ''] }), {
            ok: true,
            draft: { question: '¿Pizza?', options: ['Sí', 'No'] },
        });
        assert.deepEqual(validatePollDraft({ question: '', options: ['a', 'b'] }), { ok: false, error: 'INVALID_QUESTION' });
        assert.deepEqual(validatePollDraft({ question: 'q', options: ['solo'] }), { ok: false, error: 'INVALID_OPTIONS' });
        assert.deepEqual(validatePollDraft({ question: 'q', options: ['a', 'A'] }), { ok: false, error: 'INVALID_OPTIONS' });
        const many = Array.from({ length: MAX_OPTIONS + 1 }, (_, i) => `o${i}`);
        assert.deepEqual(validatePollDraft({ question: 'q', options: many }), { ok: false, error: 'INVALID_OPTIONS' });
    });

    test('tallyVotes cuenta, calcula porcentajes e ignora índices inválidos', () => {
        const tally = tallyVotes(['a', 'b', 'c'], [0, 0, 1, 9, -1]);
        assert.equal(tally.total, 3);
        assert.deepEqual(tally.options.map((o) => [o.votes, o.percent]), [[2, 67], [1, 33], [0, 0]]);
        assert.equal(tallyVotes(['a', 'b'], []).options[0]?.percent, 0);
    });

    test('progressBar y customId', () => {
        assert.equal(progressBar(50), '█████░░░░░');
        assert.equal(progressBar(150), '██████████');
        assert.equal(progressBar(-5), '░░░░░░░░░░');
        assert.deepEqual(parsePollCustomId(buildPollCustomId(12, 3)), { pollId: 12, optionIndex: 3 });
        assert.equal(parsePollCustomId('rr:1:2'), null);
    });
});

describe('casos de uso de encuestas', () => {
    const base = { guildId: 'g1', channelId: 'c1', createdBy: 'u1' };

    test('crear valida la entrada', async () => {
        const create = new CreatePollUseCase(new MemoryPolls());
        const ok = await create.execute({ ...base, question: 'Q', options: ['a', 'b'] });
        assert.ok(ok.ok);
        assert.deepEqual(await create.execute({ ...base, question: 'Q', options: ['a'] }), { ok: false, error: 'INVALID_OPTIONS' });
    });

    test('votar: un voto por usuario (cambiar el voto lo mueve), opción inválida y aislamiento por servidor', async () => {
        const repo = new MemoryPolls();
        const created = await new CreatePollUseCase(repo).execute({ ...base, question: 'Q', options: ['a', 'b'] });
        assert.ok(created.ok);
        const pollId = created.value.id;
        const vote = new CastVoteUseCase(repo);

        const first = await vote.execute({ guildId: 'g1', pollId, userId: 'x', optionIndex: 0 });
        assert.ok(first.ok);
        assert.equal(first.value.tally.options[0]?.votes, 1);

        const changed = await vote.execute({ guildId: 'g1', pollId, userId: 'x', optionIndex: 1 });
        assert.ok(changed.ok);
        assert.deepEqual(changed.value.tally.options.map((o) => o.votes), [0, 1]);

        assert.deepEqual(await vote.execute({ guildId: 'g1', pollId, userId: 'x', optionIndex: 5 }), { ok: false, error: 'INVALID_OPTION' });
        assert.deepEqual(await vote.execute({ guildId: 'g2', pollId, userId: 'x', optionIndex: 0 }), { ok: false, error: 'POLL_NOT_FOUND' });
    });

    test('cerrar: devuelve resultados, impide más votos y no se puede cerrar dos veces', async () => {
        const repo = new MemoryPolls();
        const created = await new CreatePollUseCase(repo).execute({ ...base, question: 'Q', options: ['a', 'b'] });
        assert.ok(created.ok);
        const pollId = created.value.id;
        await new CastVoteUseCase(repo).execute({ guildId: 'g1', pollId, userId: 'x', optionIndex: 1 });

        const closed = await new ClosePollUseCase(repo).execute({ guildId: 'g1', pollId });
        assert.ok(closed.ok);
        assert.equal(closed.value.tally.total, 1);
        assert.deepEqual(await new CastVoteUseCase(repo).execute({ guildId: 'g1', pollId, userId: 'y', optionIndex: 0 }), { ok: false, error: 'POLL_CLOSED' });
        assert.deepEqual(await new ClosePollUseCase(repo).execute({ guildId: 'g1', pollId }), { ok: false, error: 'POLL_CLOSED' });
        assert.equal((await new PollFinder(repo).results('g1', pollId))?.tally.total, 1);
    });
});
