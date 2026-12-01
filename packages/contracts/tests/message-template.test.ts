import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { messageTemplateSchema, parseTemplate, TEMPLATE_LIMITS, templateImageCardSchema, welcomeReadSchema } from '../src/index';

describe('messageTemplateSchema', () => {
    test('aplica defaults', () => {
        const parsed = messageTemplateSchema.parse({});
        assert.equal(parsed.format, 'classic');
        assert.deepEqual(parsed.blocks, []);
        assert.deepEqual(parsed.buttons, []);
    });

    test('rechaza más botones o bloques que el límite', () => {
        const button = { label: 'Reglas', url: 'https://example.com/reglas' };
        assert.ok(!messageTemplateSchema.safeParse({ buttons: Array(TEMPLATE_LIMITS.buttons + 1).fill(button) }).success);
        const block = { type: 'separator' };
        assert.ok(!messageTemplateSchema.safeParse({ blocks: Array(TEMPLATE_LIMITS.blocks + 1).fill(block) }).success);
    });

    test('rechaza botones con URL no http(s) y galerías vacías o demasiado grandes', () => {
        assert.ok(!messageTemplateSchema.safeParse({ buttons: [{ label: 'x', url: 'javascript:alert(1)' }] }).success);
        assert.ok(!messageTemplateSchema.safeParse({ blocks: [{ type: 'gallery', images: [] }] }).success);
        const image = { url: 'https://example.com/a.png' };
        assert.ok(!messageTemplateSchema.safeParse({ blocks: [{ type: 'gallery', images: Array(4).fill(image) }] }).success);
    });

    test('parseTemplate devuelve null con datos inválidos', () => {
        assert.equal(parseTemplate(null), null);
        assert.equal(parseTemplate({ format: 'otro' }), null);
        assert.equal(parseTemplate({ format: 'components' })?.format, 'components');
    });

    test('welcomeReadSchema tolera una plantilla corrupta en la base de datos', () => {
        const base = {
            enabled: true, channelId: null, message: null, embedEnabled: false, embedColor: '#7C5CFF',
            embedTitle: null, embedImageUrl: null, embedThumbnailUrl: null, embedFooter: null,
            dmEnabled: false, dmMessage: null, autoRoleId: null,
        };
        assert.equal(welcomeReadSchema.parse({ ...base, template: { format: 'roto' } }).template, null);
    });
});

describe('templateImageCardSchema', () => {
    test('rellena defaults y limita overlay y textos', () => {
        const card = templateImageCardSchema.parse({});
        assert.equal(card.design, 'classic');
        assert.equal(card.colors.ring, '#7C5CFF');
        assert.ok(!templateImageCardSchema.safeParse({ overlayOpacity: 101 }).success);
        assert.ok(!templateImageCardSchema.safeParse({ message: 'x'.repeat(101) }).success);
        assert.ok(!templateImageCardSchema.safeParse({ backgroundUrl: 'ftp://x/y.png' }).success);
    });
});
