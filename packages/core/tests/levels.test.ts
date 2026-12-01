import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { AwardXpUseCase } from '../src/levels/application/award-xp.js';
import { GrantXpUseCase, LevelFinder, ResetProgressUseCase } from '../src/levels/application/level-admin.js';
import { computeRankProgress } from '../src/levels/domain/rank-progress.js';
import { levelFromTotalXp, totalXpForLevel } from '../src/levels/domain/xp-curve.js';
import type { UserLevelData, UserLevelsRepository } from '../src/levels/domain/ports.js';
import { MemoryXpCooldownStore } from '../src/levels/infrastructure/cooldowns/memory-cooldown-store.js';
import type { LevelsSettingsData, LevelsSettingsStore } from '../src/settings/levels.store.js';

const SETTINGS: LevelsSettingsData = {
    enabled: true, xpPerMessage: 10, cooldownSeconds: 60, announceChannelId: null,
    noXpRoles: [], noXpChannels: [],
    xpRate: 1, rewardMode: 'STACK', removeOnLevelDown: false, resetOnLeave: false,
    announceMode: 'CURRENT', announceMessage: null, announceEmbedEnabled: true, announceTemplate: null,
    noXpRolesMode: 'deny', noXpChannelsMode: 'deny', voiceXpEnabled: false, voiceXpPerMinute: 5, rankCard: null,
};

class FakeUsers implements UserLevelsRepository {
    public readonly rows = new Map<string, UserLevelData>();

    public async getOrCreate(_guildId: string, userId: string): Promise<UserLevelData> {
        const found = this.rows.get(userId);
        if (found) return { ...found };
        const created = { userId, xp: 0, level: 0, messageCount: 0 };
        this.rows.set(userId, created);
        return { ...created };
    }

    public async addXp(_guildId: string, userId: string, xp: number, level: number): Promise<UserLevelData> {
        const current = await this.getOrCreate(_guildId, userId);
        const next = { ...current, xp: current.xp + xp, level, messageCount: current.messageCount + 1 };
        this.rows.set(userId, next);
        return { ...next };
    }

    public async replaceAll(_guildId: string, entries: Array<UserLevelData>): Promise<number> {
        this.rows.clear();
        for (const entry of entries) this.rows.set(entry.userId, { ...entry });
        return entries.length;
    }

    public async setXp(_guildId: string, userId: string, xp: number, level: number): Promise<UserLevelData> {
        const current = await this.getOrCreate(_guildId, userId);
        const next = { ...current, xp, level };
        this.rows.set(userId, next);
        return { ...next };
    }

    public async deleteUser(_guildId: string, userId: string): Promise<void> {
        this.rows.delete(userId);
    }

    public async getRank(): Promise<number> {
        return 3;
    }

    public async leaderboard(): Promise<{ entries: UserLevelData[]; total: number }> {
        return { entries: [...this.rows.values()], total: this.rows.size };
    }
}

class FakeSettings implements LevelsSettingsStore {
    public settings: LevelsSettingsData = { ...SETTINGS };
    public rewards: Array<{ level: number; roleId: string }> = [];
    public settingsCalls = 0;

    public async getSettings(): Promise<LevelsSettingsData> {
        this.settingsCalls += 1;
        return { ...this.settings };
    }

    public async updateSettings(): Promise<void> {}

    public async listRewards(): Promise<Array<{ level: number; roleId: string }>> {
        return this.rewards.map((reward) => ({ ...reward }));
    }

    public async upsertReward(): Promise<void> {}

    public async deleteReward(): Promise<void> {}
}

const CLOCK = { now: () => new Date(1_000_000) };

describe('rank-progress', () => {
    test('nivel 0 sin XP', () => {
        assert.deepEqual(computeRankProgress(0, 0), {
            progress: 0,
            xpForNext: totalXpForLevel(1),
            messagesToNext: Math.ceil(totalXpForLevel(1) / 15),
        });
    });

    test('a mitad de tramo', () => {
        const totalForCurrent = totalXpForLevel(2);
        const totalForNext = totalXpForLevel(3);
        const xp = Math.floor((totalForCurrent + totalForNext) / 2);
        const progress = computeRankProgress(xp, 2);
        assert.equal(progress.xpForNext, totalForNext);
        assert.ok(progress.progress >= 49 && progress.progress <= 51);
        assert.ok(progress.messagesToNext >= 1);
    });
});

describe('MemoryXpCooldownStore', () => {
    test('primera vez pasa, segunda en ventana bloquea, tras ventana pasa', () => {
        const cooldowns = new MemoryXpCooldownStore();
        const t0 = 1_700_000_000_000;
        assert.equal(cooldowns.checkAndMark('g:u', 60_000, t0), true);
        assert.equal(cooldowns.checkAndMark('g:u', 60_000, t0 + 1000), false);
        assert.equal(cooldowns.checkAndMark('g:u', 60_000, t0 + 60_001), true);
        assert.equal(cooldowns.checkAndMark('g:otro', 60_000, t0 + 1000), true);
    });

    test('sweep evicta marcas viejas', () => {
        const cooldowns = new MemoryXpCooldownStore(10);
        cooldowns.checkAndMark('g:u', 60_000, 1_000_000);
        cooldowns.sweep(1_000_011);
        assert.equal(cooldowns.checkAndMark('g:u', 60_000, 1_000_011), true);
    });
});

describe('AwardXpUseCase', () => {
    function setup() {
        const users = new FakeUsers();
        const settings = new FakeSettings();
        const cooldowns = new MemoryXpCooldownStore();
        const useCase = new AwardXpUseCase(settings, users, cooldowns, CLOCK);
        return { users, settings, useCase };
    }

    const base = { guildId: 'g1', userId: 'u1', channelId: 'c1', memberRoleIds: [] as string[], isBot: false };

    test('gates: desactivado, bot, canal y rol excluidos', async () => {
        const disabled = setup();
        disabled.settings.settings.enabled = false;
        assert.deepEqual(await disabled.useCase.execute(base), { awarded: false, leveledUp: false });
        assert.equal(disabled.users.rows.size, 0);

        const bot = setup();
        assert.deepEqual(await bot.useCase.execute({ ...base, isBot: true }), { awarded: false, leveledUp: false });

        const channel = setup();
        channel.settings.settings.noXpChannels = ['c1'];
        assert.deepEqual(await channel.useCase.execute(base), { awarded: false, leveledUp: false });

        const role = setup();
        role.settings.settings.noXpRoles = ['r1'];
        assert.deepEqual(
            await role.useCase.execute({ ...base, memberRoleIds: ['r1', 'r2'] }),
            { awarded: false, leveledUp: false },
        );
        // Sin miembro se omite el chequeo de roles (como legacy).
        assert.equal((await role.useCase.execute({ ...base, memberRoleIds: null })).awarded, true);
    });

    test('settings se consultan antes que nada (orden legacy)', async () => {
        const { settings, useCase } = setup();
        await useCase.execute({ ...base, isBot: true });
        assert.equal(settings.settingsCalls, 1);
    });

    test('cooldown bloquea el segundo mensaje inmediato', async () => {
        const { useCase } = setup();
        assert.equal((await useCase.execute(base)).awarded, true);
        assert.deepEqual(await useCase.execute(base), { awarded: false, leveledUp: false });
    });

    test('otorga XP sin subir de nivel', async () => {
        const { users, useCase } = setup();
        const result = await useCase.execute(base);
        assert.deepEqual(result, { awarded: true, leveledUp: false, level: 0 });
        assert.equal(users.rows.get('u1')?.xp, 10);
        assert.equal(users.rows.get('u1')?.messageCount, 1);
    });

    test('al subir de nivel resuelve recompensa y canal de anuncio', async () => {
        const { users, settings, useCase } = setup();
        users.rows.set('u1', { userId: 'u1', xp: 150, level: 0, messageCount: 5 });
        settings.rewards = [{ level: 1, roleId: 'r1' }];
        settings.settings.announceChannelId = 'canuncios';
        const result = await useCase.execute(base);
        assert.deepEqual(result, {
            awarded: true, leveledUp: true, newLevel: 1, grantRoleIds: ['r1'], removeRoleIds: [], announceMode: 'CURRENT', announceChannelId: 'canuncios',
        });
        // Sin canal configurado cae al canal del mensaje.
        settings.settings.announceChannelId = null;
        users.rows.set('u1', { userId: 'u1', xp: 150, level: 0, messageCount: 5 });
        const fallback = await new AwardXpUseCase(settings, users, new MemoryXpCooldownStore(), CLOCK).execute({ ...base, channelId: 'c9' });
        if (!fallback.awarded || !fallback.leveledUp) throw new Error('debió subir');
        assert.equal(fallback.announceChannelId, 'c9');
        assert.equal(levelFromTotalXp(160), 1);
    });

    test('las recompensas son acumulativas: concede todos los roles hasta el nivel', async () => {
        const { users, settings, useCase } = setup();
        users.rows.set('u1', { userId: 'u1', xp: 150, level: 0, messageCount: 5 });
        settings.rewards = [
            { level: 1, roleId: 'r1' },
            { level: 5, roleId: 'r5' },
        ];
        const result = await useCase.execute(base);
        if (!result.awarded || !result.leveledUp) throw new Error('debió subir');
        assert.deepEqual(result.grantRoleIds, ['r1']);
    });
});

describe('GrantXpUseCase y ResetProgressUseCase', () => {
    test('clamp a cero y flag de subida', async () => {
        const users = new FakeUsers();
        const grant = new GrantXpUseCase(users);
        assert.deepEqual(await grant.execute({ guildId: 'g1', userId: 'u1', amount: 200 }), {
            xp: 200, level: levelFromTotalXp(200), leveledUp: true,
        });
        assert.deepEqual(await grant.execute({ guildId: 'g1', userId: 'u1', amount: -10000 }), {
            xp: 0, level: 0, leveledUp: false,
        });
        const reset = new ResetProgressUseCase(users);
        await reset.execute({ guildId: 'g1', userId: 'u1' });
        assert.equal(users.rows.has('u1'), false);
    });
});

describe('LevelFinder', () => {
    test('rank data y leaderboard', async () => {
        const users = new FakeUsers();
        users.rows.set('u1', { userId: 'u1', xp: 160, level: 1, messageCount: 9 });
        const finder = new LevelFinder(users);
        const rank = await finder.getRankData('g1', 'u1');
        assert.equal(rank.level, 1);
        assert.equal(rank.rank, 3);
        assert.equal(rank.messageCount, 9);
        assert.equal(rank.xpForNext, totalXpForLevel(2));
        const board = await finder.getLeaderboard('g1', 2, 10);
        assert.equal(board.page, 2);
        assert.equal(board.totalPages, 1);
        assert.equal(board.total, 1);
    });
});

describe('AwardXpUseCase v2: tasa, listas y recompensas', () => {
    function build(settings: Partial<LevelsSettingsData>, rewards: Array<{ level: number; roleId: string }> = []) {
        const store = { settings: { ...SETTINGS, ...settings }, rewards };
        const fake = {
            getSettings: async () => store.settings,
            listRewards: async () => store.rewards,
        } as unknown as LevelsSettingsStore;
        const users = new FakeUsers();
        const useCase = new AwardXpUseCase(fake, users, new MemoryXpCooldownStore(), { now: () => new Date(1_000_000) });
        return { useCase, users };
    }
    const base = { guildId: 'g', userId: 'u', channelId: 'c', memberRoleIds: [] as string[], isBot: false };

    test('la tasa multiplica la XP por mensaje', async () => {
        const { useCase, users } = build({ xpRate: 2 });
        await useCase.execute(base);
        assert.equal(users.rows.get('u')?.xp, 20);
    });

    test('modo allow en canales: solo los listados dan XP', async () => {
        const { useCase } = build({ noXpChannelsMode: 'allow', noXpChannels: ['otro'] });
        assert.equal((await useCase.execute(base)).awarded, false);
        const ok = build({ noXpChannelsMode: 'allow', noXpChannels: ['c'] });
        assert.equal((await ok.useCase.execute(base)).awarded, true);
    });

    test('modo REPLACE devuelve roles a quitar al subir', async () => {
        const rewards = [{ level: 1, roleId: 'r1' }, { level: 2, roleId: 'r2' }];
        const { useCase, users } = build({ rewardMode: 'REPLACE' }, rewards);
        users.rows.set('u', { userId: 'u', xp: totalXpForLevel(1), level: 1, messageCount: 0 });
        const result = await useCase.execute({ ...base, amount: totalXpForLevel(2) - totalXpForLevel(1) });
        assert.ok(result.awarded && result.leveledUp);
        if (result.awarded && result.leveledUp) {
            assert.deepEqual(result.grantRoleIds, ['r2']);
            assert.deepEqual(result.removeRoleIds, ['r1']);
        }
    });
});
