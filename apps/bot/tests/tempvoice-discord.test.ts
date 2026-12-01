import './setup-env.js';
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ForgetTempChannelUseCase, HandleVoiceChangeUseCase, RegisterTempChannelUseCase } from '@split/core';
import type { TempVoiceRepository, TempVoiceSettingsData } from '@split/core';
import tempVoiceService from '../src/services/tempVoiceService.js';

/* eslint-disable @typescript-eslint/no-explicit-any */

class MemoryTempVoice implements TempVoiceRepository {
    public settings: TempVoiceSettingsData = { guildId: 'g1', enabled: true, triggerChannelId: 'trigger', categoryId: null, nameTemplate: 'Sala de {user}' };
    public channels = new Map<string, string>();
    public async getSettings() {
        return { ...this.settings };
    }
    public async updateSettings() {
        return { ...this.settings };
    }
    public async registerChannel(_g: string, id: string, owner: string) {
        this.channels.set(id, owner);
    }
    public async isTemporary(id: string) {
        return this.channels.has(id);
    }
    public async unregisterChannel(id: string) {
        return this.channels.delete(id);
    }
    public async listChannels() {
        return [...this.channels.keys()];
    }
}

function wire(repo: MemoryTempVoice) {
    tempVoiceService.useModule({
        handleChange: new HandleVoiceChangeUseCase(repo),
        register: new RegisterTempChannelUseCase(repo),
        forget: new ForgetTempChannelUseCase(repo),
    } as any);
}

function guildFixture(opts: { moveFails?: boolean } = {}) {
    const created: any[] = [];
    const deleted: string[] = [];
    const moved: string[] = [];
    const tempChannel = { id: 'room1', isVoiceBased: () => true, delete: async () => deleted.push('room1') };
    const guild: any = {
        id: 'g1',
        channels: {
            cache: new Map([['room1', tempChannel]]),
            create: async (options: any) => {
                created.push(options);
                return { id: 'room1', delete: async () => deleted.push('room1') };
            },
        },
    };
    const member: any = {
        id: 'u1',
        displayName: 'Ana',
        user: { bot: false },
        voice: {
            setChannel: async (channel: any) => {
                if (opts.moveFails) throw new Error('Target user is not connected to voice');
                moved.push(channel.id);
            },
        },
    };
    return { guild, member, created, deleted, moved };
}

const state = (guild: any, member: any, channelId: string | null, size = 0): any => ({
    guild,
    member,
    channelId,
    channel: channelId ? { id: channelId, parentId: null, members: { size } } : null,
});

describe('voz temporal (capa Discord)', () => {
    afterEach(() => tempVoiceService.useModule(null));

    test('al entrar al trigger crea la sala con permisos para el dueño, la registra y lo mueve', async () => {
        const repo = new MemoryTempVoice();
        wire(repo);
        const { guild, member, created, moved } = guildFixture();
        await tempVoiceService.handle(state(guild, member, null), state(guild, member, 'trigger'));
        assert.equal(created.length, 1);
        assert.equal(created[0].name, 'Sala de Ana');
        assert.equal(created[0].permissionOverwrites[0].id, 'u1');
        assert.deepEqual(moved, ['room1']);
        assert.equal(await repo.isTemporary('room1'), true);
    });

    test('al salir de la sala vacía la borra y la olvida; con gente dentro no la toca', async () => {
        const repo = new MemoryTempVoice();
        await repo.registerChannel('g1', 'room1', 'u1');
        wire(repo);
        const busy = guildFixture();
        await tempVoiceService.handle(state(busy.guild, busy.member, 'room1', 2), state(busy.guild, busy.member, null));
        assert.deepEqual(busy.deleted, []);

        const empty = guildFixture();
        await tempVoiceService.handle(state(empty.guild, empty.member, 'room1', 0), state(empty.guild, empty.member, null));
        assert.deepEqual(empty.deleted, ['room1']);
        assert.equal(await repo.isTemporary('room1'), false);
    });

    test('si no se puede mover al usuario no deja la sala huérfana', async () => {
        const repo = new MemoryTempVoice();
        wire(repo);
        const { guild, member, deleted } = guildFixture({ moveFails: true });
        await tempVoiceService.handle(state(guild, member, null), state(guild, member, 'trigger'));
        assert.deepEqual(deleted, ['room1']);
        assert.equal(await repo.isTemporary('room1'), false);
    });

    test('ignora bots y cambios sin cambio de canal', async () => {
        const repo = new MemoryTempVoice();
        wire(repo);
        const { guild, member, created } = guildFixture();
        await tempVoiceService.handle(state(guild, { ...member, user: { bot: true } }, null), state(guild, { ...member, user: { bot: true } }, 'trigger'));
        await tempVoiceService.handle(state(guild, member, 'trigger'), state(guild, member, 'trigger'));
        assert.equal(created.length, 0);
    });
});
