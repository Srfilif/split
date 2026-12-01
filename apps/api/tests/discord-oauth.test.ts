import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAuthorizeUrl, canManageGuild } from '../src/auth/discord-oauth.js';

describe('discord-oauth (paridad con auth.js)', () => {
    test('buildAuthorizeUrl incluye los parámetros necesarios', () => {
        const url = new URL(buildAuthorizeUrl({
            clientId: 'cid123',
            redirectUri: 'http://localhost:3000/auth/callback',
            state: 'state123',
        }));
        assert.equal(url.hostname, 'discord.com');
        assert.equal(url.searchParams.get('client_id'), 'cid123');
        assert.equal(url.searchParams.get('redirect_uri'), 'http://localhost:3000/auth/callback');
        assert.equal(url.searchParams.get('response_type'), 'code');
        assert.equal(url.searchParams.get('state'), 'state123');
        assert.ok(url.searchParams.get('scope')?.includes('identify'));
        assert.ok(url.searchParams.get('scope')?.includes('guilds'));
    });

    test('dueño siempre puede', () => {
        assert.equal(canManageGuild({ owner: true, permissions: '0' }), true);
    });

    test('bit Manage Guild (0x20) otorga acceso', () => {
        assert.equal(canManageGuild({ owner: false, permissions: String(0x20) }), true);
        assert.equal(canManageGuild({ owner: false, permissions: String(0x20 | 0x08) }), true);
    });

    test('sin bit ni ownership deniega', () => {
        assert.equal(canManageGuild({ owner: false, permissions: '0' }), false);
        assert.equal(canManageGuild({ owner: false, permissions: '8' }), false);
        assert.equal(canManageGuild(null), false);
        assert.equal(canManageGuild({}), false);
    });
});
