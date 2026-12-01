import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PANEL_CONFIG, parsePanelConfig, ticketPanelConfigSchema, ticketPanelWriteSchema } from '../src/index';

describe('ticketPanelConfigSchema', () => {
    test('el panel vacío tiene valores por defecto útiles', () => {
        assert.equal(DEFAULT_PANEL_CONFIG.buttons.length, 1);
        assert.equal(DEFAULT_PANEL_CONFIG.maxPerMember, 1);
        assert.equal(DEFAULT_PANEL_CONFIG.channelName, 'ticket-{number}');
        assert.equal(DEFAULT_PANEL_CONFIG.confirmClose, true);
        assert.ok(DEFAULT_PANEL_CONFIG.panelMessage.message.length > 0);
    });

    test('límites: botones, preguntas, roles y tickets por miembro', () => {
        const button = { label: 'Abrir' };
        const question = { label: 'Motivo' };
        assert.ok(!ticketPanelConfigSchema.safeParse({ buttons: [] }).success);
        assert.ok(!ticketPanelConfigSchema.safeParse({ buttons: Array(6).fill(button) }).success);
        assert.ok(!ticketPanelConfigSchema.safeParse({ questions: Array(6).fill(question) }).success);
        assert.ok(!ticketPanelConfigSchema.safeParse({ maxPerMember: 11 }).success);
        assert.ok(!ticketPanelConfigSchema.safeParse({ supportRoleIds: ['no-id'] }).success);
        assert.ok(ticketPanelConfigSchema.safeParse({ questions: Array(5).fill(question) }).success);
    });

    test('parsePanelConfig devuelve el valor por defecto con datos corruptos', () => {
        assert.deepEqual(parsePanelConfig({ maxPerMember: 'muchos' }), DEFAULT_PANEL_CONFIG);
        assert.deepEqual(parsePanelConfig(null), DEFAULT_PANEL_CONFIG);
    });
});

describe('ticketPanelWriteSchema', () => {
    test('exige nombre y canal válidos', () => {
        const channelId = '123456789012345678';
        assert.ok(ticketPanelWriteSchema.safeParse({ name: 'Soporte', channelId, config: {} }).success);
        assert.ok(!ticketPanelWriteSchema.safeParse({ name: ' ', channelId, config: {} }).success);
        assert.ok(!ticketPanelWriteSchema.safeParse({ name: 'x', channelId: 'abc', config: {} }).success);
    });
});
