import './setup-env.js';
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ConfigureStarboardUseCase, HandleStarChangeUseCase, SetStarboardMessageUseCase } from '@split/core';
import type { StarboardEntryData, StarboardRepository, StarboardSettingsData } from '@split/core';
import starboardService, { buildStarboardEmbed } from '../src/services/starboardService.js';

/* eslint-disable @typescript-eslint/no-explicit-any */

class MemoryStarboard implements StarboardRepository {
    public settings: StarboardSettingsData = { guildId: 'g1', enabled: true, channelId: 'sb', threshold: 2, allowSelfStar: false };
    public entries = new Map<string, StarboardEntryData>();
    public async getSettings() {
        return { ...this.settings };
    }
    public async updateSettings(_g: string, patch: Partial<Omit<StarboardSettingsData, 'guildId'>>) {
        this.settings = { ...this.settings, ...patch };
        return { ...this.settings };
    }
    public async findEntry(_g: string, id: string) {
        return this.entries.get(id) ?? null;
    }
    public async saveEntry(entry: StarboardEntryData) {
        this.entries.set(entry.sourceMessageId, { ...entry });
    }
}

function wire(repo: MemoryStarboard) {
    starboardService.useModule({
        handleChange: new HandleStarChangeUseCase(repo),
        setMessage: new SetStarboardMessageUseCase(repo),
        configure: new ConfigureStarboardUseCase(repo),
    } as any);
}

/** Mensaje de Discord falso con su canal de starboard y reacción ⭐. */
function fixture(starrers: Array<{ id: string; bot?: boolean }>) {
    const sbSent: any[] = [];
    const sbEdited: any[] = [];
    const sbDeleted: string[] = [];
    const starboardChannel: any = {
        isTextBased: () => true,
        send: async (p: any) => {
            sbSent.push(p);
            return { id: 'sbm1' };
        },
        messages: {
            fetch: async () => ({ edit: async (p: any) => sbEdited.push(p), delete: async () => sbDeleted.push('x') }),
        },
    };
    const message: any = {
        id: 'm1',
        channelId: 'c1',
        guildId: 'g1',
        url: 'https://discord.com/channels/g1/c1/m1',
        content: 'mensaje genial',
        createdAt: new Date(),
        partial: false,
        inGuild: () => true,
        author: { id: 'author', bot: false, username: 'ana', displayAvatarURL: () => 'https://a/x.png' },
        attachments: { find: () => undefined },
        guild: { channels: { cache: new Map([['sb', starboardChannel]]) } },
    };
    const reaction: any = {
        partial: false,
        emoji: { name: '⭐' },
        message,
        users: {
            fetch: async () => ({
                filter: (fn: (u: any) => boolean) => starrers.filter(fn),
            }),
        },
    };
    return { reaction, sbSent, sbEdited, sbDeleted };
}

describe('starboard (capa Discord)', () => {
    afterEach(() => starboardService.useModule(null));

    test('publica al alcanzar el umbral, actualiza al subir y retira al bajar', async () => {
        const repo = new MemoryStarboard();
        wire(repo);

        const two = fixture([{ id: 'a' }, { id: 'b' }]);
        assert.equal((await starboardService.handleReaction(two.reaction, { id: 'a' } as any))?.kind, 'post');
        assert.equal(two.sbSent.length, 1);
        assert.match(two.sbSent[0].content, /⭐ \*\*2\*\* \| <#c1>/);
        assert.equal(repo.entries.get('m1')?.starboardMessageId, 'sbm1');

        const three = fixture([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
        assert.equal((await starboardService.handleReaction(three.reaction, { id: 'c' } as any))?.kind, 'update');
        assert.equal(three.sbEdited.length, 1);

        const one = fixture([{ id: 'a' }]);
        assert.equal((await starboardService.handleReaction(one.reaction, { id: 'a' } as any))?.kind, 'remove');
        assert.equal(one.sbDeleted.length, 1);
        assert.equal(repo.entries.get('m1')?.starboardMessageId, null);
    });

    test('ignora bots, la estrella del autor y otros emojis', async () => {
        const repo = new MemoryStarboard();
        wire(repo);

        const mixed = fixture([{ id: 'author' }, { id: 'robot', bot: true }, { id: 'a' }]);
        const action = await starboardService.handleReaction(mixed.reaction, { id: 'a' } as any);
        assert.equal(action?.kind, 'none');
        assert.equal(mixed.sbSent.length, 0);

        const other = fixture([{ id: 'a' }, { id: 'b' }]);
        other.reaction.emoji.name = '👍';
        assert.equal(await starboardService.handleReaction(other.reaction, { id: 'a' } as any), null);
    });

    test('buildStarboardEmbed muestra el contador, canal y enlace', () => {
        const { reaction } = fixture([]);
        const built = buildStarboardEmbed(reaction.message, 6);
        assert.match(built.content, /🌟 \*\*6\*\* \| <#c1>/);
        assert.match(JSON.stringify(built.embeds[0]?.toJSON()), /Ir al mensaje/);
    });
});
