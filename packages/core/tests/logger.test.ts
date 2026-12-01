import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { LOG_EVENTS, VALID_EVENTS } from '../src/logger/domain/log-events.js';
import type { LoggerDispatchSource } from '../src/logger/domain/ports.js';
import {
    buildLogPayload,
    categoryColorForEvent,
    renderPlainLog,
    setupCategoryForEvent,
    tagSeed,
    truncateText,
} from '../src/logger/domain/log-payload.js';
import { DispatchLogUseCase } from '../src/logger/application/dispatch-log.js';

const SAMPLES: Record<string, Record<string, unknown>> = {
    MESSAGE_DELETE: { content: 'hola', authorTag: 'A#1', authorId: 'u1', channelId: 'c1', attachmentsCount: 2, avatarUrl: 'https://x/a.png', messageId: 'm1', createdAt: new Date(0) },
    MESSAGE_EDIT: { authorTag: 'A#1', authorId: 'u1', channelId: 'c1', before: 'a', after: 'b', avatarUrl: 'https://x/a.png', messageId: 'm1' },
    MESSAGE_BULK_DELETE: { count: 25, channelId: 'c1' },
    MEMBER_JOIN: { tag: 'A#1', userId: 'u1', avatarUrl: 'https://x/a.png', memberCount: 100, createdAt: '2020-01-01T00:00:00.000Z' },
    MEMBER_LEAVE: { tag: 'A#1', userId: 'u1', roles: 'r1, r2', joinedAt: '2020-01-01T00:00:00.000Z', avatarUrl: 'https://x/a.png' },
    MEMBER_BAN: { tag: 'A#1', userId: 'u1', reason: 'spam', avatarUrl: 'https://x/a.png' },
    MEMBER_UNBAN: { tag: 'A#1', userId: 'u1', executedBy: 'Mod#1', avatarUrl: 'https://x/a.png' },
    MEMBER_KICK: { tag: 'A#1', userId: 'u1', reason: null, executedBy: null, avatarUrl: 'https://x/a.png' },
    MEMBER_TIMEOUT: { tag: 'A#1', userId: 'u1', active: true, timeoutUntil: '2030-01-01T00:00:00.000Z', executedBy: null, avatarUrl: 'https://x/a.png' },
    MEMBER_ROLE_UPDATE: { tag: 'A#1', userId: 'u1', rolesAdded: [{ id: 'r1', name: 'X' }], rolesRemoved: [], executedBy: null, avatarUrl: 'https://x/a.png' },
    MEMBER_NICKNAME_UPDATE: { tag: 'A#1', userId: 'u1', before: 'a', after: 'b', avatarUrl: 'https://x/a.png' },
    ROLE_CREATE: { name: 'Mod', color: '#fff', roleId: 'r1', executedBy: null },
    ROLE_DELETE: { name: 'Mod', roleId: 'r1', executedBy: 'Mod#1' },
    ROLE_UPDATE: { name: 'Mod', roleId: 'r1', changes: [{ name: 'Color', value: 'a → b', inline: true }] },
    CHANNEL_CREATE: { name: 'general', typeName: 'Texto', channelId: 'c1', executedBy: null },
    CHANNEL_DELETE: { name: 'general', typeName: 'Texto', channelId: 'c1', executedBy: null },
    CHANNEL_UPDATE: { name: 'general', channelId: 'c1', changes: [] },
    VOICE_JOIN: { tag: 'A#1', userId: 'u1', channelName: 'Voz', avatarUrl: 'https://x/a.png' },
    VOICE_LEAVE: { tag: 'A#1', userId: 'u1', channelName: 'Voz', durationText: '5 min', avatarUrl: 'https://x/a.png' },
    VOICE_MOVE: { tag: 'A#1', userId: 'u1', movedByMod: null, fromChannel: 'A', toChannel: 'B', avatarUrl: 'https://x/a.png' },
    VOICE_UPDATE: { tag: 'A#1', userId: 'u1', changes: [], avatarUrl: 'https://x/a.png' },
    GUILD_UPDATE: { changes: [] },
    EMOJI_CREATE: { name: 'x', emojiId: 'e1', executedBy: null, imageUrl: 'https://x/e.png' },
    EMOJI_DELETE: { name: 'x', emojiId: 'e1', executedBy: null },
    INVITE_CREATE: { code: 'abc', channelId: 'c1', inviterTag: 'A#1', expiresText: 'Nunca', maxUses: null },
    INVITE_DELETE: { code: 'abc', channelId: null, executedBy: null },
    AUTOMOD_ACTION: { matched: 'x'.repeat(600), tag: 'A#1', userId: 'u1', channelId: 'c1', rule: 'R', action: 'TIMEOUT', avatarUrl: 'https://x/a.png' },
};

describe('log-payload', () => {
    test('los 26 eventos + VOICE_UPDATE construyen título', () => {
        for (const event of [...VALID_EVENTS, 'VOICE_UPDATE']) {
            const payload = buildLogPayload(event, SAMPLES[event] ?? {});
            assert.ok(payload.title, event);
        }
        assert.equal(LOG_EVENTS.length, 26);
    });

    test('casos con ramas', () => {
        const bulk = buildLogPayload('MEMBER_BAN', SAMPLES.MEMBER_BAN ?? {});
        assert.ok((bulk.fields ?? []).some((field) => field.value === 'spam'));
        const empty = buildLogPayload('ROLE_UPDATE', { name: 'R', roleId: 'r', changes: [] });
        assert.equal(empty.description, 'Se actualizó un rol (sin cambios detectables).');
        const guild = buildLogPayload('GUILD_UPDATE', { changes: [] });
        assert.ok(guild.description?.includes('sin cambios detectables'));
        const automod = buildLogPayload('AUTOMOD_ACTION', SAMPLES.AUTOMOD_ACTION ?? {});
        assert.ok((automod.description?.length ?? 0) <= 503);
        const unknown = buildLogPayload('NOPE', {});
        assert.equal(unknown.title, 'Evento: NOPE');
    });

    test('helpers: truncate, tag, colores y categorías', () => {
        assert.equal(truncateText('abcdef', 5), 'ab...');
        assert.equal(truncateText('abc', 5), 'abc');
        assert.ok(tagSeed('Ana#1') >= 0 && tagSeed('Ana#1') <= 5);
        assert.equal(categoryColorForEvent('MESSAGE_DELETE'), '#ED4245');
        assert.equal(categoryColorForEvent('NOPE'), '#FF6B35');
        assert.equal(setupCategoryForEvent('MESSAGE_DELETE'), 'messages');
        assert.equal(setupCategoryForEvent('AUTOMOD_ACTION'), 'moderation');
        assert.equal(setupCategoryForEvent('GUILD_UPDATE'), 'server');
    });

    test('renderPlainLog con tope de 2000', () => {
        const text = renderPlainLog({ title: 'T', description: 'D', fields: [{ name: 'F', value: 'V' }] });
        assert.ok(text.includes('**T**'));
        assert.ok(text.includes('**F:** V'));
        const long = renderPlainLog({ title: 'T', description: 'x'.repeat(3000) });
        assert.equal(long.length, 2000);
    });
});

interface FakeConfig {
    channelId: string;
    enabled: boolean;
    useEmbed: boolean;
    color: string;
}

class FakeSource implements LoggerDispatchSource {
    private readonly settings: { enabled: boolean } | null;
    private readonly config: FakeConfig | null;

    public constructor(settings: { enabled: boolean } | null, config: FakeConfig | null) {
        this.settings = settings;
        this.config = config;
    }

    public async findSettings(): Promise<{ enabled: boolean } | null> {
        return this.settings;
    }

    public async getConfig(): Promise<{ channelId: string; enabled: boolean; useEmbed: boolean; color: string } | null> {
        return this.config;
    }
}

describe('DispatchLogUseCase', () => {
    test('gates: settings, enabled y config', async () => {
        const full = { channelId: 'c1', enabled: true, useEmbed: true, color: '#fff' };
        assert.deepEqual(
            await new DispatchLogUseCase(new FakeSource({ enabled: true }, full)).execute({ guildId: 'g1', event: 'MESSAGE_DELETE' }),
            { dispatch: true, channelId: 'c1', useEmbed: true, color: '#fff' },
        );
        assert.deepEqual(
            await new DispatchLogUseCase(new FakeSource(null, full)).execute({ guildId: 'g1', event: 'X' }),
            { dispatch: false },
        );
        assert.deepEqual(
            await new DispatchLogUseCase(new FakeSource({ enabled: false }, full)).execute({ guildId: 'g1', event: 'X' }),
            { dispatch: false },
        );
        assert.deepEqual(
            await new DispatchLogUseCase(new FakeSource({ enabled: true }, null)).execute({ guildId: 'g1', event: 'X' }),
            { dispatch: false },
        );
        assert.deepEqual(
            await new DispatchLogUseCase(new FakeSource({ enabled: true }, { ...full, enabled: false })).execute({ guildId: 'g1', event: 'X' }),
            { dispatch: false },
        );
    });
});
