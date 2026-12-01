import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { TempVoiceRepository, TempVoiceSettingsData } from '../src/temp-voice/domain/ports.js';
import { decideVoiceAction, isValidTemplate, renderChannelName } from '../src/temp-voice/domain/temp-voice.js';
import {
    ConfigureTempVoiceUseCase,
    ForgetTempChannelUseCase,
    HandleVoiceChangeUseCase,
    RegisterTempChannelUseCase,
} from '../src/temp-voice/application/temp-voice-use-cases.js';

class MemoryTempVoice implements TempVoiceRepository {
    public settings: TempVoiceSettingsData = {
        guildId: 'g1',
        enabled: true,
        triggerChannelId: 'trigger',
        categoryId: 'cat',
        nameTemplate: 'Sala de {user}',
    };
    public channels = new Map<string, string>();
    public async getSettings() {
        return { ...this.settings };
    }
    public async updateSettings(_g: string, patch: Partial<Omit<TempVoiceSettingsData, 'guildId'>>) {
        this.settings = { ...this.settings, ...patch };
        return { ...this.settings };
    }
    public async registerChannel(_g: string, channelId: string, ownerId: string) {
        this.channels.set(channelId, ownerId);
    }
    public async isTemporary(channelId: string) {
        return this.channels.has(channelId);
    }
    public async unregisterChannel(channelId: string) {
        return this.channels.delete(channelId);
    }
    public async listChannels() {
        return [...this.channels.keys()];
    }
}

const base = { guildId: 'g1', userId: 'u1', username: 'ana' };

describe('reglas de voz temporal', () => {
    test('renderChannelName sustituye, recorta y tiene respaldo', () => {
        assert.equal(renderChannelName('Sala de {user}', 'ana'), 'Sala de ana');
        assert.equal(renderChannelName('{user}', 'x'.repeat(200)).length, 100);
        assert.equal(renderChannelName('   ', 'ana'), 'ana');
    });

    test('isValidTemplate', () => {
        assert.equal(isValidTemplate('Sala {user}'), true);
        assert.equal(isValidTemplate('   '), false);
        assert.equal(isValidTemplate('x'.repeat(81)), false);
    });

    test('decideVoiceAction: entrar al trigger crea; salir de sala vacía borra; mover entre salas hace ambas', () => {
        const common = { userId: 'u1', username: 'ana', triggerChannelId: 'trigger', categoryId: 'cat', nameTemplate: '{user}' };
        assert.deepEqual(
            decideVoiceAction({ ...common, afterChannelId: 'trigger', beforeChannelId: null, beforeIsTemporary: false, beforeMemberCount: 0 }),
            [{ kind: 'create', name: 'ana', categoryId: 'cat', ownerId: 'u1' }],
        );
        assert.deepEqual(
            decideVoiceAction({ ...common, afterChannelId: null, beforeChannelId: 'tmp', beforeIsTemporary: true, beforeMemberCount: 0 }),
            [{ kind: 'delete', channelId: 'tmp' }],
        );
        assert.deepEqual(
            decideVoiceAction({ ...common, afterChannelId: null, beforeChannelId: 'tmp', beforeIsTemporary: true, beforeMemberCount: 2 }),
            [],
        );
        assert.deepEqual(
            decideVoiceAction({ ...common, afterChannelId: 'trigger', beforeChannelId: 'tmp', beforeIsTemporary: true, beforeMemberCount: 0 }).map((d) => d.kind),
            ['create', 'delete'],
        );
    });
});

describe('casos de uso de voz temporal', () => {
    test('configurar valida la plantilla', async () => {
        const repo = new MemoryTempVoice();
        const configure = new ConfigureTempVoiceUseCase(repo);
        assert.deepEqual(await configure.execute({ guildId: 'g1', nameTemplate: '  ' }), { ok: false, error: 'INVALID_TEMPLATE' });
        const ok = await configure.execute({ guildId: 'g1', nameTemplate: 'Zona de {user}' });
        assert.ok(ok.ok);
        assert.equal(ok.value.nameTemplate, 'Zona de {user}');
        assert.equal(ok.value.triggerChannelId, 'trigger');
    });

    test('flujo: entra al trigger (crea), se registra, y al salir vacía se borra', async () => {
        const repo = new MemoryTempVoice();
        const handle = new HandleVoiceChangeUseCase(repo);
        const created = await handle.execute({ ...base, beforeChannelId: null, afterChannelId: 'trigger', beforeMemberCount: 0 });
        assert.deepEqual(created.map((d) => d.kind), ['create']);
        await new RegisterTempChannelUseCase(repo).execute({ guildId: 'g1', channelId: 'room1', ownerId: 'u1' });

        const left = await handle.execute({ ...base, beforeChannelId: 'room1', afterChannelId: null, beforeMemberCount: 0 });
        assert.deepEqual(left, [{ kind: 'delete', channelId: 'room1' }]);
        assert.equal(await new ForgetTempChannelUseCase(repo).execute({ channelId: 'room1' }), true);
        assert.equal(await new ForgetTempChannelUseCase(repo).execute({ channelId: 'room1' }), false);
    });

    test('desactivado no crea salas pero sigue limpiando las existentes; las salas normales nunca se borran', async () => {
        const repo = new MemoryTempVoice();
        await repo.updateSettings('g1', { enabled: false });
        await repo.registerChannel('g1', 'room1', 'u1');
        const handle = new HandleVoiceChangeUseCase(repo);
        assert.deepEqual(await handle.execute({ ...base, beforeChannelId: null, afterChannelId: 'trigger', beforeMemberCount: 0 }), []);
        assert.deepEqual((await handle.execute({ ...base, beforeChannelId: 'room1', afterChannelId: null, beforeMemberCount: 0 })).map((d) => d.kind), ['delete']);
        assert.deepEqual(await handle.execute({ ...base, beforeChannelId: 'general', afterChannelId: null, beforeMemberCount: 0 }), []);
    });
});
