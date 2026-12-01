import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { computeRoleChanges, passesList } from '../src/levels/domain/reward-roles.js';

const REWARDS = [
    { level: 5, roleId: 'r5' },
    { level: 10, roleId: 'r10' },
    { level: 20, roleId: 'r20' },
];

describe('computeRoleChanges', () => {
    test('STACK acumula todas las alcanzadas', () => {
        assert.deepEqual(computeRoleChanges(REWARDS, 12, 'STACK', false), { add: ['r5', 'r10'], remove: [] });
    });

    test('REPLACE conserva la más alta y quita las anteriores', () => {
        assert.deepEqual(computeRoleChanges(REWARDS, 12, 'REPLACE', false), { add: ['r10'], remove: ['r5'] });
    });

    test('removeOnLevelDown quita las de niveles no alcanzados', () => {
        const changes = computeRoleChanges(REWARDS, 7, 'STACK', true);
        assert.deepEqual(changes, { add: ['r5'], remove: ['r10', 'r20'] });
    });

    test('sin nivel alcanzado no añade nada', () => {
        assert.deepEqual(computeRoleChanges(REWARDS, 1, 'REPLACE', true), { add: [], remove: ['r5', 'r10', 'r20'] });
    });

    test('un mismo rol en varios niveles no se quita si sigue vigente', () => {
        const shared = [{ level: 5, roleId: 'x' }, { level: 10, roleId: 'x' }];
        assert.deepEqual(computeRoleChanges(shared, 6, 'STACK', true), { add: ['x'], remove: [] });
    });
});

describe('passesList', () => {
    test('deny: los listados no ganan', () => {
        assert.equal(passesList(['a'], ['a'], 'deny'), false);
        assert.equal(passesList(['b'], ['a'], 'deny'), true);
    });
    test('allow: solo los listados ganan (lista vacía = todos)', () => {
        assert.equal(passesList(['a'], ['a'], 'allow'), true);
        assert.equal(passesList(['b'], ['a'], 'allow'), false);
        assert.equal(passesList(['b'], [], 'allow'), true);
    });
});
