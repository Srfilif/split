import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { AutomodStrikeRepository, NewStrikeData } from '../src/automod/domain/ports.js';
import { ClearStrikesUseCase, RecordStrikeUseCase } from '../src/automod/application/automod-use-cases.js';

class FakeStrikes implements AutomodStrikeRepository {
    public added: NewStrikeData[] = [];
    public add(data: NewStrikeData): Promise<void> {
        this.added.push(data);
        return Promise.resolve();
    }
    public list(): Promise<{ strikes: []; total: number }> {
        return Promise.resolve({ strikes: [], total: 0 });
    }
    public clear(): Promise<number> {
        return Promise.resolve(3);
    }
}

describe('automod use cases', () => {
    test('RecordStrike trunca el contenido a 200 caracteres', async () => {
        const repo = new FakeStrikes();
        await new RecordStrikeUseCase(repo).execute({
            guildId: 'g', userId: 'u', module: 'WORDS', action: 'DELETE', content: 'x'.repeat(500),
        });
        assert.equal(repo.added[0]?.content?.length, 200);
    });

    test('RecordStrike normaliza contenido ausente a null', async () => {
        const repo = new FakeStrikes();
        await new RecordStrikeUseCase(repo).execute({ guildId: 'g', userId: 'u', module: 'SPAM', action: 'DELETE' });
        assert.equal(repo.added[0]?.content, null);
    });

    test('ClearStrikes devuelve el conteo', async () => {
        const out = await new ClearStrikesUseCase(new FakeStrikes()).execute({ guildId: 'g', userId: 'u' });
        assert.deepEqual(out, { count: 3 });
    });
});
