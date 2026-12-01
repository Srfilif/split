import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { StarboardEntryData, StarboardRepository, StarboardSettingsData } from '../src/starboard/domain/ports.js';
import { decideStarAction, isValidThreshold, starTier } from '../src/starboard/domain/starboard.js';
import {
    ConfigureStarboardUseCase,
    HandleStarChangeUseCase,
    SetStarboardMessageUseCase,
} from '../src/starboard/application/starboard-use-cases.js';

class MemoryStarboard implements StarboardRepository {
    public settings: StarboardSettingsData = { guildId: 'g1', enabled: true, channelId: 'sb', threshold: 3, allowSelfStar: false };
    public entries = new Map<string, StarboardEntryData>();
    public async getSettings() {
        return { ...this.settings };
    }
    public async updateSettings(_guildId: string, patch: Partial<Omit<StarboardSettingsData, 'guildId'>>) {
        this.settings = { ...this.settings, ...patch };
        return { ...this.settings };
    }
    public async findEntry(_guildId: string, sourceMessageId: string) {
        return this.entries.get(sourceMessageId) ?? null;
    }
    public async saveEntry(entry: StarboardEntryData) {
        this.entries.set(entry.sourceMessageId, { ...entry });
    }
}

const base = { guildId: 'g1', sourceChannelId: 'c1', sourceMessageId: 'm1', authorId: 'author' };

describe('reglas del starboard', () => {
    test('decideStarAction cubre las cuatro transiciones', () => {
        assert.deepEqual(decideStarAction({ count: 3, threshold: 3, alreadyPosted: false }), { kind: 'post', count: 3 });
        assert.deepEqual(decideStarAction({ count: 5, threshold: 3, alreadyPosted: true }), { kind: 'update', count: 5 });
        assert.deepEqual(decideStarAction({ count: 2, threshold: 3, alreadyPosted: true }), { kind: 'remove' });
        assert.deepEqual(decideStarAction({ count: 2, threshold: 3, alreadyPosted: false }), { kind: 'none' });
    });

    test('umbral válido y niveles de emoji', () => {
        assert.equal(isValidThreshold(3), true);
        assert.equal(isValidThreshold(0), false);
        assert.equal(isValidThreshold(26), false);
        assert.equal(isValidThreshold(2.5), false);
        assert.deepEqual([1, 5, 10, 15].map(starTier), ['⭐', '🌟', '✨', '💫']);
    });
});

describe('casos de uso del starboard', () => {
    test('configurar valida el umbral y conserva lo no enviado', async () => {
        const repo = new MemoryStarboard();
        const configure = new ConfigureStarboardUseCase(repo);
        assert.deepEqual(await configure.execute({ guildId: 'g1', threshold: 99 }), { ok: false, error: 'INVALID_THRESHOLD' });
        const ok = await configure.execute({ guildId: 'g1', threshold: 5 });
        assert.ok(ok.ok);
        assert.deepEqual([ok.value.threshold, ok.value.channelId, ok.value.enabled], [5, 'sb', true]);
    });

    test('ciclo completo: no alcanza, publica, actualiza y retira', async () => {
        const repo = new MemoryStarboard();
        const handle = new HandleStarChangeUseCase(repo);

        const low = await handle.execute({ ...base, starrerIds: ['a', 'b'] });
        assert.ok(!low.ignored);
        assert.equal(low.action.kind, 'none');
        assert.equal(repo.entries.size, 0);

        const post = await handle.execute({ ...base, starrerIds: ['a', 'b', 'c'] });
        assert.ok(!post.ignored);
        assert.equal(post.action.kind, 'post');
        await new SetStarboardMessageUseCase(repo).execute({ entry: post.entry, starboardMessageId: 'sbm1' });

        const more = await handle.execute({ ...base, starrerIds: ['a', 'b', 'c', 'd'] });
        assert.ok(!more.ignored);
        assert.deepEqual(more.action, { kind: 'update', count: 4 });
        assert.equal(more.entry.starboardMessageId, 'sbm1');

        const drop = await handle.execute({ ...base, starrerIds: ['a'] });
        assert.ok(!drop.ignored);
        assert.equal(drop.action.kind, 'remove');
    });

    test('la estrella del autor y los duplicados no cuentan salvo que se permita', async () => {
        const repo = new MemoryStarboard();
        const handle = new HandleStarChangeUseCase(repo);
        const noSelf = await handle.execute({ ...base, starrerIds: ['author', 'a', 'a', 'b'] });
        assert.ok(!noSelf.ignored);
        assert.equal(noSelf.entry.starCount, 2);
        await repo.updateSettings('g1', { allowSelfStar: true });
        const self = await handle.execute({ ...base, starrerIds: ['author', 'a', 'b'] });
        assert.ok(!self.ignored);
        assert.equal(self.action.kind, 'post');
    });

    test('se ignora si está desactivado, sin canal o si el origen es el propio starboard', async () => {
        const repo = new MemoryStarboard();
        const handle = new HandleStarChangeUseCase(repo);
        assert.deepEqual(await handle.execute({ ...base, sourceChannelId: 'sb', starrerIds: ['a', 'b', 'c'] }), { ignored: true });
        await repo.updateSettings('g1', { enabled: false });
        assert.deepEqual(await handle.execute({ ...base, starrerIds: ['a', 'b', 'c'] }), { ignored: true });
        await repo.updateSettings('g1', { enabled: true, channelId: null });
        assert.deepEqual(await handle.execute({ ...base, starrerIds: ['a', 'b', 'c'] }), { ignored: true });
    });
});
