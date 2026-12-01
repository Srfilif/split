import './setup-env.js';
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CastVoteUseCase, CreatePollUseCase, PollFinder, buildPollCustomId } from '@split/core';
import type { NewPoll, PollData, PollRepository } from '@split/core';
import pollService, { buildPollButtons, buildPollEmbed } from '../src/services/pollService.js';

/* eslint-disable @typescript-eslint/no-explicit-any */

class MemoryPolls implements PollRepository {
    public rows = new Map<number, PollData>();
    public voteRows = new Map<string, number>();
    public async create(data: NewPoll) {
        const poll: PollData = { id: this.rows.size + 1, messageId: null, closed: false, ...data };
        this.rows.set(poll.id, poll);
        return poll;
    }
    public async findById(guildId: string, id: number) {
        const p = this.rows.get(id);
        return p && p.guildId === guildId ? { ...p } : null;
    }
    public async setMessageId() {}
    public async upsertVote(pollId: number, userId: string, optionIndex: number) {
        this.voteRows.set(`${pollId}:${userId}`, optionIndex);
    }
    public async votes(pollId: number) {
        return [...this.voteRows].filter(([k]) => k.startsWith(`${pollId}:`)).map(([, v]) => v);
    }
    public async close() {
        return true;
    }
}

function fakeButton(customId: string, userId = 'u1') {
    const out: { updates: any[]; replies: any[] } = { updates: [], replies: [] };
    const interaction: any = {
        customId,
        guildId: 'g1',
        guildLocale: 'en-US',
        user: { id: userId },
        inCachedGuild: () => true,
        update: async (payload: any) => out.updates.push(payload),
        reply: async (payload: any) => out.replies.push(payload),
    };
    return { interaction, out };
}

describe('encuestas (capa Discord)', () => {
    afterEach(() => pollService.useModule(null));

    test('buildPollButtons crea un botón por opción y los desactiva al cerrar', () => {
        const poll: PollData = { id: 7, guildId: 'g1', channelId: 'c', messageId: null, question: 'Q', options: ['a', 'b', 'c'], closed: false, createdBy: 'u' };
        const open = buildPollButtons(poll)[0]?.components ?? [];
        assert.equal(open.length, 3);
        assert.equal((open[0]?.toJSON() as { custom_id: string }).custom_id, buildPollCustomId(7, 0));
        const closed = buildPollButtons({ ...poll, closed: true })[0]?.components ?? [];
        assert.ok(closed.every((b) => (b.toJSON() as { disabled?: boolean }).disabled === true));
    });

    test('un voto actualiza el mensaje con el recuento y barras', async () => {
        const repo = new MemoryPolls();
        const created = await new CreatePollUseCase(repo).execute({ guildId: 'g1', channelId: 'c', createdBy: 'u', question: '¿Pizza?', options: ['Sí', 'No'] });
        assert.ok(created.ok);
        pollService.useModule({ vote: new CastVoteUseCase(repo), finder: new PollFinder(repo) } as any);

        const { interaction, out } = fakeButton(buildPollCustomId(created.value.id, 0));
        assert.equal(await pollService.handleButton(interaction), true);
        const embed = out.updates[0].embeds[0].toJSON();
        assert.match(embed.description, /100% \(1\)/);
        assert.match(embed.footer.text, /1 votes/);
    });

    test('responde con error localizado si la encuesta no existe y ignora botones ajenos', async () => {
        pollService.useModule({ vote: new CastVoteUseCase(new MemoryPolls()) } as any);
        const missing = fakeButton(buildPollCustomId(99, 0));
        await pollService.handleButton(missing.interaction);
        assert.match(missing.out.replies[0].content, /no poll with that ID/);
        const foreign = fakeButton('rr:1:2');
        assert.equal(await pollService.handleButton(foreign.interaction), false);
    });

    test('buildPollEmbed marca la encuesta cerrada', () => {
        const poll: PollData = { id: 2, guildId: 'g', channelId: 'c', messageId: null, question: 'Q', options: ['a', 'b'], closed: true, createdBy: 'u' };
        const embed = buildPollEmbed(poll, { total: 0, options: [{ index: 0, label: 'a', votes: 0, percent: 0 }, { index: 1, label: 'b', votes: 0, percent: 0 }] }, 'es').toJSON();
        assert.match(embed.footer?.text ?? '', /cerrada/);
    });
});
