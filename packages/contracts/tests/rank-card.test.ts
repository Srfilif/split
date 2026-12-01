import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_RANK_CARD, levelsReadSchema, parseRankCard, rankCardSchema } from '../src/index';

describe('rankCardSchema', () => {
    test('defaults y límites', () => {
        assert.equal(DEFAULT_RANK_CARD.design, 'classic');
        assert.ok(!rankCardSchema.safeParse({ overlayOpacity: 101 }).success);
        assert.ok(!rankCardSchema.safeParse({ backgroundUrl: 'http://x/y.png' }).success);
        assert.ok(!rankCardSchema.safeParse({ colors: { text: 'rojo' } }).success);
    });

    test('parseRankCard tolera datos corruptos', () => {
        assert.deepEqual(parseRankCard({ design: 'raro' }), DEFAULT_RANK_CARD);
        assert.deepEqual(parseRankCard(null), DEFAULT_RANK_CARD);
    });

    test('levelsReadSchema tolera plantilla y tarjeta corruptas', () => {
        const base = {
            enabled: true, xpPerMessage: 15, cooldownSeconds: 60, announceChannelId: null, noXpRoles: [], noXpChannels: [],
            rewards: [], xpRate: 1, rewardMode: 'STACK', removeOnLevelDown: false, resetOnLeave: false,
            announceMode: 'CURRENT', announceMessage: null, announceEmbedEnabled: true, noXpRolesMode: 'deny',
            noXpChannelsMode: 'deny', voiceXpEnabled: false, voiceXpPerMinute: 5,
        };
        const parsed = levelsReadSchema.parse({ ...base, announceTemplate: { format: 'roto' }, rankCard: { design: 'x' } });
        assert.equal(parsed.announceTemplate, null);
        assert.equal(parsed.rankCard, null);
    });
});
