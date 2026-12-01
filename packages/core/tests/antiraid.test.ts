import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { AntiRaidRepository, AntiRaidSettingsData } from '../src/antiraid/domain/ports.js';
import { JoinTracker, RAID_MODE_MS, isAction, validateConfig } from '../src/antiraid/domain/antiraid.js';
import { ConfigureAntiRaidUseCase, HandleMemberJoinUseCase } from '../src/antiraid/application/antiraid-use-cases.js';

class MemoryAntiRaid implements AntiRaidRepository {
    public settings: AntiRaidSettingsData = {
        guildId: 'g1',
        enabled: true,
        joinThreshold: 3,
        windowSeconds: 10,
        action: 'TIMEOUT',
        alertChannelId: 'alerts',
    };
    public async getSettings() {
        return { ...this.settings };
    }
    public async updateSettings(_g: string, patch: Partial<Omit<AntiRaidSettingsData, 'guildId'>>) {
        this.settings = { ...this.settings, ...patch };
        return { ...this.settings };
    }
}

describe('reglas del antiraid', () => {
    test('validateConfig acota umbral, ventana y acción', () => {
        assert.equal(validateConfig({ joinThreshold: 5, windowSeconds: 10, action: 'KICK' }), null);
        assert.equal(validateConfig({ joinThreshold: 1 }), 'INVALID_THRESHOLD');
        assert.equal(validateConfig({ joinThreshold: 51 }), 'INVALID_THRESHOLD');
        assert.equal(validateConfig({ windowSeconds: 2 }), 'INVALID_WINDOW');
        assert.equal(validateConfig({ windowSeconds: 121 }), 'INVALID_WINDOW');
        assert.equal(validateConfig({ action: 'BAN' }), 'INVALID_ACTION');
        assert.equal(isAction('ALERT'), true);
    });

    test('JoinTracker dispara al llegar al umbral dentro de la ventana, una sola vez', () => {
        const tracker = new JoinTracker();
        assert.deepEqual(tracker.record('g', 'a', 0, 3, 10), { raid: false, triggered: false, userIds: [] });
        assert.deepEqual(tracker.record('g', 'b', 2000, 3, 10), { raid: false, triggered: false, userIds: [] });
        assert.deepEqual(tracker.record('g', 'c', 4000, 3, 10), { raid: true, triggered: true, userIds: ['a', 'b', 'c'] });
        // En modo oleada: se marca solo al recién llegado y no se vuelve a avisar.
        assert.deepEqual(tracker.record('g', 'd', 5000, 3, 10), { raid: true, triggered: false, userIds: ['d'] });
    });

    test('entradas espaciadas fuera de la ventana no cuentan, y cada servidor es independiente', () => {
        const tracker = new JoinTracker();
        tracker.record('g1', 'a', 0, 3, 10);
        tracker.record('g1', 'b', 6000, 3, 10);
        assert.equal(tracker.record('g1', 'c', 12_000, 3, 10).raid, false); // 'a' ya salió de la ventana
        tracker.record('g2', 'x', 0, 3, 10);
        assert.equal(tracker.record('g2', 'y', 1000, 3, 10).raid, false);
    });

    test('el modo oleada termina tras RAID_MODE_MS y reset lo corta', () => {
        const tracker = new JoinTracker();
        ['a', 'b', 'c'].forEach((u, i) => tracker.record('g', u, i * 100, 3, 10));
        assert.equal(tracker.record('g', 'd', 1000, 3, 10).raid, true);
        assert.equal(tracker.record('g', 'e', RAID_MODE_MS + 1000, 3, 10).raid, false);
        ['a', 'b', 'c'].forEach((u, i) => tracker.record('h', u, i * 100, 3, 10));
        tracker.reset('h');
        assert.equal(tracker.record('h', 'z', 500, 3, 10).raid, false);
    });

    test('un mismo usuario que reentra no infla el recuento', () => {
        const tracker = new JoinTracker();
        tracker.record('g', 'a', 0, 3, 10);
        tracker.record('g', 'a', 1000, 3, 10);
        assert.equal(tracker.record('g', 'a', 2000, 3, 10).raid, false);
    });
});

describe('casos de uso del antiraid', () => {
    test('configurar valida y conserva lo no enviado', async () => {
        const repo = new MemoryAntiRaid();
        const configure = new ConfigureAntiRaidUseCase(repo, new JoinTracker());
        assert.deepEqual(await configure.execute({ guildId: 'g1', action: 'BAN' }), { ok: false, error: 'INVALID_ACTION' });
        const ok = await configure.execute({ guildId: 'g1', joinThreshold: 8 });
        assert.ok(ok.ok);
        assert.deepEqual([ok.value.joinThreshold, ok.value.action, ok.value.alertChannelId], [8, 'TIMEOUT', 'alerts']);
    });

    test('al entrar: nada hasta el umbral, luego decisión de oleada con la acción configurada', async () => {
        const repo = new MemoryAntiRaid();
        let now = 0;
        const handle = new HandleMemberJoinUseCase(repo, new JoinTracker(), { now: () => new Date(now) });
        assert.deepEqual(await handle.execute({ guildId: 'g1', userId: 'a' }), { kind: 'none' });
        now = 1000;
        assert.deepEqual(await handle.execute({ guildId: 'g1', userId: 'b' }), { kind: 'none' });
        now = 2000;
        assert.deepEqual(await handle.execute({ guildId: 'g1', userId: 'c' }), {
            kind: 'raid',
            action: 'TIMEOUT',
            userIds: ['a', 'b', 'c'],
            triggered: true,
            alertChannelId: 'alerts',
        });
    });

    test('desactivado no hace nada y reconfigurar reinicia el modo oleada', async () => {
        const repo = new MemoryAntiRaid();
        const tracker = new JoinTracker();
        let now = 0;
        const handle = new HandleMemberJoinUseCase(repo, tracker, { now: () => new Date(now) });
        const configure = new ConfigureAntiRaidUseCase(repo, tracker);

        await repo.updateSettings('g1', { enabled: false });
        for (const u of ['a', 'b', 'c', 'd']) assert.deepEqual(await handle.execute({ guildId: 'g1', userId: u }), { kind: 'none' });

        await configure.execute({ guildId: 'g1', enabled: true });
        for (const u of ['a', 'b', 'c']) {
            now += 100;
            await handle.execute({ guildId: 'g1', userId: u });
        }
        await configure.execute({ guildId: 'g1', joinThreshold: 3 });
        now += 100;
        assert.deepEqual(await handle.execute({ guildId: 'g1', userId: 'e' }), { kind: 'none' });
    });
});
