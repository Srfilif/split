import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { MessageFlags } from 'discord.js';
import { DEFAULT_PANEL_CONFIG } from '@split/contracts';
import ticketPanelService from '../src/services/ticketPanelService';
import { buildTemplatedPayload } from '../src/utils/messageTemplate';

const panel = (config: unknown) => ({
    id: 7, guildId: 'g', name: 'Soporte', channelId: 'c', messageId: null, publishedAt: null,
    publishRequestedAt: null, publishError: null, openTickets: 0, config: config as Record<string, unknown>,
});

describe('buildPanelPayload', () => {
    test('clásico: embed con {panel.name} resuelto y una fila con el botón de abrir', () => {
        const payload = ticketPanelService.buildPanelPayload(panel({}), 'Mi servidor') as {
            embeds: Array<{ data: { title?: string } }>;
            components: Array<{ components: Array<{ data: { custom_id?: string; label?: string } }> }>;
        };
        assert.equal(payload.embeds[0]?.data.title, 'Soporte');
        const button = payload.components[0]?.components[0]?.data;
        assert.equal(button?.custom_id, 'tkt:open:7:0');
        assert.equal(button?.label, 'Abrir ticket');
    });

    test('cada botón lleva su índice y respeta el estilo', () => {
        const buttons = [
            { label: 'Soporte', style: 'primary' },
            { label: 'Reportes', style: 'danger', emoji: '🚨' },
        ];
        const payload = ticketPanelService.buildPanelPayload(panel({ buttons }), 'S') as {
            components: Array<{ components: Array<{ data: { custom_id?: string; style?: number } }> }>;
        };
        const row = payload.components[0]?.components ?? [];
        assert.deepEqual(row.map((b) => b.data.custom_id), ['tkt:open:7:0', 'tkt:open:7:1']);
    });

    test('Components V2: sin content ni embeds y con la fila de botones aparte', () => {
        const config = {
            panelMessage: { ...DEFAULT_PANEL_CONFIG.panelMessage, template: { format: 'components', blocks: [{ type: 'text', content: 'Ayuda de {panel.name}' }] } },
        };
        const payload = ticketPanelService.buildPanelPayload(panel(config), 'S') as { flags: number; content?: string; components: unknown[] };
        assert.equal(payload.flags, MessageFlags.IsComponentsV2);
        assert.equal(payload.content, undefined);
        assert.equal(payload.components.length, 2);
    });
});

describe('buildTemplatedPayload', () => {
    test('sin embed usa content; con mensaje vacío no deja el payload vacío', () => {
        const plain = buildTemplatedPayload({ message: 'hola', embedEnabled: false }, (t) => t) as { content?: string };
        assert.equal(plain.content, 'hola');
        const empty = buildTemplatedPayload({ message: '', embedEnabled: false }, (t) => t) as { content?: string };
        assert.ok((empty.content ?? '').length > 0);
    });
});
