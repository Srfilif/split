import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { MessageFlags } from 'discord.js';
import { applyTemplate } from '../src/utils/messageTemplate';

const resolve = (text: string): string => text.replace('{user.mention}', '@Ana').replace('{avatar}', 'https://cdn.example/a.png');

describe('applyTemplate', () => {
    test('sin plantilla devuelve el payload clásico intacto', () => {
        const classic = { content: 'hola' };
        assert.equal(applyTemplate(classic, null, resolve), classic);
    });

    test('clásico + botones añade una fila de enlaces', () => {
        const payload = applyTemplate(
            { content: 'hola' },
            { format: 'classic', buttons: [{ label: 'Reglas', url: 'https://example.com/r' }] },
            resolve,
        ) as { content: string; components: unknown[] };
        assert.equal(payload.content, 'hola');
        assert.equal(payload.components.length, 1);
    });

    test('botones con URL inválida tras resolver se descartan', () => {
        const payload = applyTemplate({ content: 'x' }, { format: 'classic', buttons: [{ label: 'x', url: 'https://example.com' }] }, () => 'no-url');
        assert.equal((payload as { components?: unknown[] }).components, undefined);
    });

    test('components genera Components V2 sin content ni embeds', () => {
        const payload = applyTemplate(
            { content: 'ignorado' },
            {
                format: 'components',
                accentColor: '#7C5CFF',
                blocks: [
                    { type: 'text', content: '{user.mention} bienvenida' },
                    { type: 'separator' },
                    { type: 'gallery', images: [{ url: '{avatar}' }] },
                ],
                buttons: [{ label: 'Reglas', url: 'https://example.com/r' }],
            },
            resolve,
        ) as { content?: string; flags: number; components: unknown[] };
        assert.equal(payload.flags, MessageFlags.IsComponentsV2);
        assert.equal(payload.content, undefined);
        assert.equal(payload.components.length, 2); // contenedor + fila de botones
    });

    test('components sin contenido válido cae al modo clásico', () => {
        const classic = { content: 'respaldo' };
        const payload = applyTemplate(classic, { format: 'components', blocks: [{ type: 'text', content: '   ' }] }, resolve);
        assert.equal(payload, classic);
    });
});
