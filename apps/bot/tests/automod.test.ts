import './setup-env.js';
// Sin logs a archivo durante los tests (el Logger lo lee al importarse)

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import automodService from '../src/services/automodService.js';

describe('handleMessage — anti-invite (regresión: _isInviteWhitelisted es async)', () => {
    const baseSettings = {
        enabled: true,
        exemptChannels: '[]',
        exemptRoles: '[]',
        whitelistInvites: '[]',
        whitelistLinks: '[]',
        bannedWords: '[]',
        antiInvite: true,
        antiLinks: false,
        antiWords: false,
        antiMention: false,
        antiMassEmoji: false,
        antiSpam: false,
        maxMentions: 5,
        maxEmojis: 10,
        spamMessages: 5,
        spamWindowSec: 5,
        action: 'DELETE',
        timeoutSeconds: 600,
        logChannelId: null,
    };

    function mockMessage(content) {
        return {
            id: `m-${Math.random().toString(36).slice(2)}`,
            content,
            guildId: 'g1',
            channelId: 'c1',
            guild: { id: 'g1', name: 'Test', channels: { cache: new Map() } },
            author: { id: 'u1', tag: 'User#0001', bot: false },
            member: {
                roles: { cache: { some: () => false } },
                permissions: { has: () => false },
                moderatable: false,
            },
            delete: async () => {},
        };
    }

    function stubPrisma(settings) {
        Object.defineProperty(automodService, 'prisma', {
            value: {
                autoModSettings: { upsert: async () => settings },
                autoModWhitelistWord: { findMany: async () => [] },
                autoModStrike: { create: async () => ({ id: 1 }) },
            },
            configurable: true,
        });
    }

    function unstub() {
        Reflect.deleteProperty(automodService, 'prisma');
        automodService.init(null);
        automodService._inviteCache = new Map();
    }

    test('una invite dispara la acción configurada', async () => {
        stubPrisma({ ...baseSettings });
        try {
            const result = await automodService.handleMessage(mockMessage('únete a discord.gg/spam123'));
            assert.equal(result.module, 'INVITE');
            assert.equal(result.action, 'DELETE');
        } finally {
            unstub();
        }
    });

    test('una invite de un guild whitelisteado se permite', async () => {
        stubPrisma({ ...baseSettings, whitelistInvites: '["g-allowed"]' });
        automodService.init({ fetchInvite: async () => ({ guild: { id: 'g-allowed' } }) });
        try {
            const result = await automodService.handleMessage(mockMessage('mira discord.gg/amigos456'));
            assert.equal(result.module, null);
            assert.equal(result.action, null);
        } finally {
            unstub();
        }
    });

    test('un mensaje limpio no dispara nada', async () => {
        stubPrisma({ ...baseSettings });
        try {
            const result = await automodService.handleMessage(mockMessage('hola a todos, ¿cómo están?'));
            assert.equal(result.module, null);
            assert.equal(result.action, null);
        } finally {
            unstub();
        }
    });
});