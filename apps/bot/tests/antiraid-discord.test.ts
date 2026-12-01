import './setup-env.js';
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ConfigureAntiRaidUseCase, HandleMemberJoinUseCase, JoinTracker } from '@split/core';
import type { AntiRaidAction, AntiRaidRepository, AntiRaidSettingsData } from '@split/core';
import antiRaidService from '../src/services/antiRaidService.js';

/* eslint-disable @typescript-eslint/no-explicit-any */

class MemoryAntiRaid implements AntiRaidRepository {
    public settings: AntiRaidSettingsData;
    public constructor(action: AntiRaidAction) {
        this.settings = { guildId: 'g1', enabled: true, joinThreshold: 3, windowSeconds: 10, action, alertChannelId: 'alerts' };
    }
    public async getSettings() {
        return { ...this.settings };
    }
    public async updateSettings(_g: string, patch: Partial<Omit<AntiRaidSettingsData, 'guildId'>>) {
        this.settings = { ...this.settings, ...patch };
        return { ...this.settings };
    }
}

function wire(action: AntiRaidAction) {
    const repo = new MemoryAntiRaid(action);
    const tracker = new JoinTracker();
    let now = 0;
    antiRaidService.useModule({
        handleJoin: new HandleMemberJoinUseCase(repo, tracker, { now: () => new Date(now) }),
        configure: new ConfigureAntiRaidUseCase(repo, tracker),
    } as any);
    return { tick: (ms: number) => (now += ms) };
}

interface Log {
    kicked: string[];
    timedOut: string[];
    alerts: any[];
}

function guildWith(ids: string[], log: Log, opts: { kickable?: boolean } = {}) {
    const members = new Map<string, any>();
    const make = (id: string): any => ({
        id,
        user: { bot: false },
        kickable: opts.kickable ?? true,
        moderatable: true,
        kick: async () => log.kicked.push(id),
        timeout: async () => log.timedOut.push(id),
    });
    const channel = { isTextBased: () => true, send: async (p: any) => log.alerts.push(p) };
    const guild: any = {
        id: 'g1',
        name: 'Mi Server',
        channels: { cache: new Map([['alerts', channel]]) },
        members: { fetch: async (id: string) => members.get(id) ?? null },
    };
    ids.forEach((id) => {
        const m = make(id);
        m.guild = guild;
        members.set(id, m);
    });
    return { guild, members };
}

describe('antiraid (capa Discord)', () => {
    afterEach(() => antiRaidService.useModule(null));

    test('al llegar al umbral expulsa a toda la oleada y avisa una sola vez', async () => {
        const clock = wire('KICK');
        const log: Log = { kicked: [], timedOut: [], alerts: [] };
        const { members } = guildWith(['a', 'b', 'c', 'd'], log);

        assert.equal(await antiRaidService.handleJoin(members.get('a')), false);
        clock.tick(1000);
        assert.equal(await antiRaidService.handleJoin(members.get('b')), false);
        clock.tick(1000);
        assert.equal(await antiRaidService.handleJoin(members.get('c')), true);
        assert.deepEqual(log.kicked.sort(), ['a', 'b', 'c']);
        assert.equal(log.alerts.length, 1);

        // Siguiente entrada en modo oleada: se expulsa sin nueva alerta.
        clock.tick(1000);
        assert.equal(await antiRaidService.handleJoin(members.get('d')), true);
        assert.deepEqual(log.kicked.sort(), ['a', 'b', 'c', 'd']);
        assert.equal(log.alerts.length, 1);
    });

    test('TIMEOUT silencia sin expulsar; ALERT solo avisa y deja dar la bienvenida', async () => {
        const timeoutClock = wire('TIMEOUT');
        const t1: Log = { kicked: [], timedOut: [], alerts: [] };
        const g1 = guildWith(['a', 'b', 'c'], t1);
        for (const id of ['a', 'b', 'c']) {
            timeoutClock.tick(500);
            await antiRaidService.handleJoin(g1.members.get(id));
        }
        assert.deepEqual(t1.timedOut.sort(), ['a', 'b', 'c']);
        assert.deepEqual(t1.kicked, []);

        const alertClock = wire('ALERT');
        const t2: Log = { kicked: [], timedOut: [], alerts: [] };
        const g2 = guildWith(['a', 'b', 'c'], t2);
        let last = true;
        for (const id of ['a', 'b', 'c']) {
            alertClock.tick(500);
            last = await antiRaidService.handleJoin(g2.members.get(id));
        }
        assert.equal(last, false);
        assert.deepEqual([...t2.kicked, ...t2.timedOut], []);
        assert.equal(t2.alerts.length, 1);
    });

    test('no sanciona a quien el bot no puede expulsar y tolera fallos', async () => {
        const clock = wire('KICK');
        const log: Log = { kicked: [], timedOut: [], alerts: [] };
        const { members } = guildWith(['a', 'b', 'c'], log, { kickable: false });
        let sanctioned = true;
        for (const id of ['a', 'b', 'c']) {
            clock.tick(500);
            sanctioned = await antiRaidService.handleJoin(members.get(id));
        }
        assert.equal(sanctioned, false);
        assert.deepEqual(log.kicked, []);
    });

    test('ignora bots', async () => {
        wire('KICK');
        const log: Log = { kicked: [], timedOut: [], alerts: [] };
        const { members } = guildWith(['a'], log);
        members.get('a').user.bot = true;
        assert.equal(await antiRaidService.handleJoin(members.get('a')), false);
    });
});
