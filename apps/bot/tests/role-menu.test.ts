import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ComponentType } from 'discord.js';
import { roleMenuConfigSchema } from '@split/contracts';
import roleMenuService from '../src/services/roleMenuService';

const R1 = '111111111111111111';
const R2 = '222222222222222222';
const menu = { id: 4, guildId: 'g', name: 'Colores', channelId: '1', messageId: null, publishedAt: null, publishRequestedAt: null, publishError: null, config: {} };

describe('buildPayload', () => {
    test('desplegable: opciones con el id del rol y máximo acotado a los roles disponibles', () => {
        const config = roleMenuConfigSchema.parse({
            mode: 'dropdown', maxSelect: 5,
            items: [{ roleId: R1, label: 'Rojo', emoji: '🔴' }, { roleId: R2, label: 'Azul', description: 'Frío' }],
        });
        const payload = roleMenuService.buildPayload(menu, config, 'S') as {
            components: Array<{ components: Array<{ toJSON: () => { custom_id: string; max_values: number; min_values: number; options: Array<{ value: string }> } }> }>;
        };
        const select = payload.components[0]?.components[0]?.toJSON();
        assert.equal(select?.custom_id, 'rmenu:4');
        assert.equal(select?.max_values, 2);
        assert.equal(select?.min_values, 0, 'se pueden quitar todos los roles');
        assert.deepEqual(select?.options.map((o) => o.value), [R1, R2]);
    });

    test('botones: filas de 5 con customId por rol', () => {
        const items = Array.from({ length: 7 }, (_, i) => ({ roleId: `${i + 1}`.repeat(18), label: `Rol ${i}` }));
        const config = roleMenuConfigSchema.parse({ mode: 'buttons', items });
        const payload = roleMenuService.buildPayload(menu, config, 'S') as { components: Array<{ components: Array<{ data: { custom_id: string; type: number } }> }> };
        assert.equal(payload.components.length, 2);
        assert.equal(payload.components[0]?.components.length, 5);
        assert.equal(payload.components[1]?.components.length, 2);
        assert.equal(payload.components[0]?.components[0]?.data.custom_id, `rmenu:4:${'1'.repeat(18)}`);
        assert.equal(payload.components[0]?.components[0]?.data.type, ComponentType.Button);
    });
});

describe('roleMenuConfigSchema', () => {
    test('rechaza roles repetidos, menús vacíos y más de 25 roles', () => {
        assert.ok(!roleMenuConfigSchema.safeParse({ items: [] }).success);
        assert.ok(!roleMenuConfigSchema.safeParse({ items: [{ roleId: R1, label: 'a' }, { roleId: R1, label: 'b' }] }).success);
        const many = Array.from({ length: 26 }, (_, i) => ({ roleId: `${(i % 9) + 1}`.repeat(17) + String(i % 10), label: 'x' }));
        assert.ok(!roleMenuConfigSchema.safeParse({ items: many }).success);
    });
});
