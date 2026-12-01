import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ButtonStyle } from 'discord.js';
import { defaultFormConfig, formConfigSchema } from '@split/contracts';
import formService, { buildFields } from '../src/services/formService';

const base = {
    id: 12, formId: 'f1', guildId: 'g1', userId: '123456789012345678', username: 'ana', status: null as string | null,
    reviewedBy: null, messageId: null, channelId: null, postedAt: null, postError: null, createdAt: new Date(0),
    answers: [{ label: 'Nombre', value: 'Ana' }], formType: 'FORM', formName: 'Postulación', formConfig: {},
};

describe('buildFields', () => {
    test('respeta los límites de Discord', () => {
        const many = Array.from({ length: 40 }, (_, i) => ({ label: `P${i}`, value: 'x'.repeat(100) }));
        assert.equal(buildFields(many).length, 25);
        const [field] = buildFields([{ label: 'L'.repeat(400), value: 'V'.repeat(3000) }]);
        assert.equal(field?.name.length, 256);
        assert.equal(field?.value.length, 1024);
        assert.equal(buildFields([{ label: 'a', value: '' }])[0]?.value, '—');
    });
});

describe('buildMessage', () => {
    const config = (extra: Record<string, unknown> = {}) => formConfigSchema.parse({ ...defaultFormConfig('FORM'), ...extra });

    test('formulario normal: muestra al autor y menciona roles', () => {
        const cfg = config({ publication: { channelId: '111111111111111111', mentionRoleIds: ['222222222222222222'] } });
        const message = formService.buildMessage(base, cfg) as { content?: string; embeds: Array<{ data: { author?: { name: string }; footer?: { text: string } } }> };
        assert.equal(message.content, '<@&222222222222222222>');
        assert.equal(message.embeds[0]?.data.author?.name, 'ana');
        assert.equal(message.embeds[0]?.data.footer?.text, 'Envío #12');
    });

    test('anónimo: no revela al autor', () => {
        const cfg = config({ publication: { channelId: '111111111111111111', anonymous: true } });
        const message = formService.buildMessage(base, cfg) as { embeds: Array<{ data: { author?: unknown; description?: string } }> };
        assert.equal(message.embeds[0]?.data.author, undefined);
        assert.ok(!JSON.stringify(message.embeds[0]?.data).includes('123456789012345678'));
    });

    test('apelación: siempre identifica al usuario y trae botones Aprobar y Rechazar', () => {
        const cfg = config({ publication: { channelId: '111111111111111111', anonymous: true } });
        const message = formService.buildMessage({ ...base, formType: 'BAN_APPEAL' }, cfg) as {
            embeds: Array<{ data: { author?: { name: string } } }>;
            components: Array<{ components: Array<{ data: { custom_id: string; style: number } }> }>;
        };
        assert.equal(message.embeds[0]?.data.author?.name, 'ana');
        const buttons = message.components[0]?.components ?? [];
        assert.deepEqual(buttons.map((b) => b.data.custom_id), ['frm:appeal:approve:12', 'frm:appeal:reject:12']);
        assert.equal(buttons[0]?.data.style, ButtonStyle.Success);
    });

    test('sin menciones no deja allowedMentions abiertos', () => {
        const message = formService.buildMessage(base, config({ publication: { channelId: '111111111111111111' } })) as { allowedMentions: { roles: string[]; users: string[] } };
        assert.deepEqual(message.allowedMentions, { roles: [], users: [] });
    });
});
