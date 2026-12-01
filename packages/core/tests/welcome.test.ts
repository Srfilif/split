import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
    isValidHexColor,
    isValidImageUrl,
    mapStylePatch,
    validateAutorole,
    validateWelcomeMessage,
} from '../src/welcome/domain/welcome-rules.js';
import { DecideLeaveUseCase, DecideWelcomeUseCase } from '../src/welcome/application/welcome-decisions.js';
import type { LeaveSettingsData, WelcomeSettingsData } from '../src/settings/welcome.store.js';

const WELCOME: WelcomeSettingsData = {
    enabled: true, channelId: 'c1', message: 'hola', embedEnabled: true, embedColor: '#5865F2',
    embedTitle: null, embedImageUrl: null, embedThumbnailUrl: null, embedFooter: null, template: null,
    dmEnabled: true, dmMessage: 'dm!', autoRoleId: 'r1',
};

const LEAVE: LeaveSettingsData = {
    enabled: true, channelId: 'c2', message: 'adiós', embedEnabled: false, embedColor: '#ED4245',
    embedTitle: null, embedImageUrl: null, embedThumbnailUrl: null, embedFooter: null, template: null,
};

describe('welcome-rules', () => {
    test('validateWelcomeMessage: corto, largo y ok', () => {
        assert.deepEqual(validateWelcomeMessage('ab'), { valid: false, error: 'TOO_SHORT' });
        assert.deepEqual(validateWelcomeMessage('x'.repeat(2001)), { valid: false, error: 'TOO_LONG' });
        assert.deepEqual(validateWelcomeMessage('abc'), { valid: true });
    });

    test('isValidHexColor e isValidImageUrl', () => {
        assert.equal(isValidHexColor('#ff0000'), true);
        assert.equal(isValidHexColor('#FFF'), true);
        assert.equal(isValidHexColor('rojo'), false);
        assert.equal(isValidImageUrl('https://x.com/a.png'), true);
        assert.equal(isValidImageUrl('ftp://x'), false);
    });

    test('mapStylePatch: quitar limpia, vacío y URLs malas fallan', () => {
        assert.deepEqual(
            mapStylePatch({ titulo: 'T', imagen: 'quitar', miniatura: null, pie: null }),
            { ok: true, patch: { embedTitle: 'T', embedImageUrl: null } },
        );
        assert.deepEqual(
            mapStylePatch({ titulo: null, imagen: null, miniatura: null, pie: null }),
            { ok: false, error: 'EMPTY' },
        );
        assert.deepEqual(
            mapStylePatch({ titulo: null, imagen: 'notaurl', miniatura: null, pie: null }),
            { ok: false, error: 'BAD_URL' },
        );
        assert.deepEqual(
            mapStylePatch({ titulo: null, imagen: null, miniatura: 'quitar', pie: null }),
            { ok: true, patch: { embedThumbnailUrl: null } },
        );
    });

    test('validateAutorole: everyone, managed, jerarquía', () => {
        assert.deepEqual(validateAutorole({ isEveryone: true, isManaged: false, rolePosition: 1, botHighestPosition: 5 }), { ok: false, error: 'EVERYONE' });
        assert.deepEqual(validateAutorole({ isEveryone: false, isManaged: true, rolePosition: 1, botHighestPosition: 5 }), { ok: false, error: 'MANAGED' });
        assert.deepEqual(validateAutorole({ isEveryone: false, isManaged: false, rolePosition: 5, botHighestPosition: 5 }), { ok: false, error: 'TOO_HIGH' });
        assert.deepEqual(validateAutorole({ isEveryone: false, isManaged: false, rolePosition: 4, botHighestPosition: 5 }), { ok: true });
    });
});

describe('DecideWelcomeUseCase', () => {
    test('bots y sin config no hacen nada', async () => {
        const decide = new DecideWelcomeUseCase();
        assert.deepEqual(
            await decide.execute({ settings: WELCOME, isBot: true, channelSendable: true }),
            { send: false, channelId: null, dmTemplate: null, autoRoleId: null },
        );
        assert.deepEqual(
            await decide.execute({ settings: null, isBot: false, channelSendable: true }),
            { send: false, channelId: null, dmTemplate: null, autoRoleId: null },
        );
    });

    test('todo activo envía + DM + autorol', async () => {
        const decide = new DecideWelcomeUseCase();
        assert.deepEqual(
            await decide.execute({ settings: WELCOME, isBot: false, channelSendable: true }),
            { send: true, channelId: 'c1', dmTemplate: 'dm!', autoRoleId: 'r1' },
        );
    });

    test('DM y autorol son independientes del envío', async () => {
        const decide = new DecideWelcomeUseCase();
        const off = await decide.execute({
            settings: { ...WELCOME, enabled: false },
            isBot: false,
            channelSendable: true,
        });
        assert.deepEqual(off, { send: false, channelId: 'c1', dmTemplate: 'dm!', autoRoleId: 'r1' });
        const noChannel = await decide.execute({ settings: WELCOME, isBot: false, channelSendable: false });
        assert.equal(noChannel.send, false);
        assert.equal(noChannel.dmTemplate, 'dm!');
    });
});

describe('DecideLeaveUseCase', () => {
    test('gates de bots, config y canal', async () => {
        const decide = new DecideLeaveUseCase();
        assert.deepEqual(
            await decide.execute({ settings: LEAVE, isBot: false, channelSendable: true }),
            { send: true, channelId: 'c2' },
        );
        assert.deepEqual(
            await decide.execute({ settings: LEAVE, isBot: true, channelSendable: true }),
            { send: false, channelId: null },
        );
        assert.deepEqual(
            await decide.execute({ settings: null, isBot: false, channelSendable: true }),
            { send: false, channelId: null },
        );
        assert.deepEqual(
            await decide.execute({ settings: { ...LEAVE, enabled: false }, isBot: false, channelSendable: true }),
            { send: false, channelId: null },
        );
    });
});
