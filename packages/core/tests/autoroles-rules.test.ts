import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { canManageRole, computeSelectionChanges, dueChanges, matchingRules, toggleAction } from '../src/autoroles/domain/autoroles-rules.js';

describe('matchingRules', () => {
    const rules = [
        { roleId: 'all', target: 'all' as const, delayMinutes: 0 },
        { roleId: 'h', target: 'humans' as const, delayMinutes: 0 },
        { roleId: 'b', target: 'bots' as const, delayMinutes: 0 },
    ];
    test('personas y bots reciben reglas distintas', () => {
        assert.deepEqual(matchingRules(rules, false).map((r) => r.roleId), ['all', 'h']);
        assert.deepEqual(matchingRules(rules, true).map((r) => r.roleId), ['all', 'b']);
    });
});

describe('computeSelectionChanges', () => {
    const menu = ['a', 'b', 'c'];
    test('da lo elegido y quita lo que dejó de elegir, sin tocar roles ajenos al menú', () => {
        const changes = computeSelectionChanges(menu, ['b'], new Set(['a', 'x']));
        assert.deepEqual(changes, { add: ['b'], remove: ['a'] });
    });
    test('no repite roles que ya tiene y elegir nada los quita todos', () => {
        assert.deepEqual(computeSelectionChanges(menu, ['a'], new Set(['a'])), { add: [], remove: [] });
        assert.deepEqual(computeSelectionChanges(menu, [], new Set(['a', 'c', 'x'])), { add: [], remove: ['a', 'c'] });
    });
    test('ignora valores que no pertenecen al menú (manipulados)', () => {
        assert.deepEqual(computeSelectionChanges(menu, ['admin-role'], new Set()), { add: [], remove: [] });
    });
});

test('toggleAction', () => {
    assert.equal(toggleAction('a', new Set(['a'])), 'remove');
    assert.equal(toggleAction('a', new Set()), 'add');
});

describe('dueChanges', () => {
    test('solo los vencidos y ordenados', () => {
        const now = new Date('2026-12-01T12:00:00Z');
        const rows = [
            { id: 1, runAt: new Date('2026-12-01T12:00:01Z') },
            { id: 2, runAt: new Date('2026-12-01T11:00:00Z') },
            { id: 3, runAt: new Date('2026-12-01T10:00:00Z') },
        ];
        assert.deepEqual(dueChanges(rows, now).map((r) => r.id), [3, 2]);
    });
});

test('canManageRole respeta la jerarquía', () => {
    assert.equal(canManageRole(3, 5, false), true);
    assert.equal(canManageRole(5, 5, false), false);
    assert.equal(canManageRole(9, 5, true), true);
});
