import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { hasReachedTicketLimit, isPanelStaff, renderPanelChannelName, resolveTicketText } from '../src/tickets/domain/panel-rules.js';

describe('renderPanelChannelName', () => {
    test('rellena la plantilla y normaliza', () => {
        assert.equal(renderPanelChannelName('ticket-{number}', { number: 7, username: 'Ana', panelName: 'Soporte' }), 'ticket-7');
        assert.equal(
            renderPanelChannelName('{panel.name} {user.name}', { number: 1, username: 'Ñandú Pro!', panelName: 'Ayuda Técnica' }),
            'ayuda-tecnica-nandu-pro',
        );
    });
    test('si queda vacío usa ticket-N y respeta el máximo', () => {
        assert.equal(renderPanelChannelName('!!!', { number: 3, username: 'x', panelName: 'y' }), 'ticket-3');
        assert.equal(renderPanelChannelName('a'.repeat(300), { number: 1, username: 'x', panelName: 'y' }).length, 100);
    });
});

describe('resolveTicketText', () => {
    test('sustituye variables conocidas y deja el resto', () => {
        const text = resolveTicketText('Hola {user.mention}, ticket #{ticket.number} {desconocida} {reason}', {
            userMention: '<@1>',
            ticketNumber: 4,
        });
        assert.equal(text, 'Hola <@1>, ticket #4 {desconocida} {reason}');
    });
});

describe('isPanelStaff', () => {
    test('admin, rol de soporte o nada', () => {
        assert.equal(isPanelStaff({ hasManageGuild: true, supportRoleIds: [], memberRoleIds: [] }), true);
        assert.equal(isPanelStaff({ hasManageGuild: false, supportRoleIds: ['r1'], memberRoleIds: ['r1'] }), true);
        assert.equal(isPanelStaff({ hasManageGuild: false, supportRoleIds: ['r1'], memberRoleIds: ['r2'] }), false);
        assert.equal(isPanelStaff({ hasManageGuild: false, supportRoleIds: [], memberRoleIds: ['r1'] }), false);
        assert.equal(isPanelStaff({ hasManageGuild: true, supportRoleIds: [], memberRoleIds: null }), false);
    });
});

test('hasReachedTicketLimit', () => {
    assert.equal(hasReachedTicketLimit(1, 1), true);
    assert.equal(hasReachedTicketLimit(0, 1), false);
});
