import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_RANK_CARD, rankCardSchema } from '@split/contracts';
import { renderRankCard } from '../src/utils/rankCardImage';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const data = { username: 'Ana Maria', level: 12, rank: 3, xpInLevel: 340, xpNeeded: 900 };

describe('renderRankCard', () => {
    for (const design of ['classic', 'left', 'right'] as const) {
        for (const font of ['inter', 'space-grotesk', 'jetbrains-mono'] as const) {
            test(`genera un PNG (${design}, ${font})`, async () => {
                const card = rankCardSchema.parse({ design, font });
                const png = await renderRankCard(card, data, 'https://example.com/a.png', { loadImage: async () => null });
                assert.deepEqual(png.subarray(0, 4), PNG);
            });
        }
    }

    test('con XP en 0 o desbordada no falla', async () => {
        const loaders = { loadImage: async () => null };
        const empty = await renderRankCard(DEFAULT_RANK_CARD, { ...data, xpInLevel: 0, xpNeeded: 0 }, 'x', loaders);
        const over = await renderRankCard(DEFAULT_RANK_CARD, { ...data, xpInLevel: 5000, xpNeeded: 900 }, 'x', loaders);
        assert.deepEqual(empty.subarray(0, 4), PNG);
        assert.deepEqual(over.subarray(0, 4), PNG);
    });
});
