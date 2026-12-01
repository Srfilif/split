import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { checkAccess, computeFormState, requiresLogin, validateAnswers } from '../src/forms/domain/form-rules.js';
import type { RuleAccess, RuleQuestion } from '../src/forms/domain/form-rules.js';

const NOW = new Date('2026-12-01T12:00:00Z');
const ACCESS: RuleAccess = { mode: 'anyone', roleMode: 'allow', roleIds: [], oncePerUser: false, cooldownSeconds: 0 };

describe('computeFormState', () => {
    test('interruptor, fechas y límite de respuestas', () => {
        assert.equal(computeFormState({ open: true }, 0, NOW), 'open');
        assert.equal(computeFormState({ open: false }, 0, NOW), 'closed');
        assert.equal(computeFormState({ open: true, opensAt: '2026-12-02T00:00:00Z' }, 0, NOW), 'scheduled');
        assert.equal(computeFormState({ open: true, closesAt: '2026-12-01T12:00:00Z' }, 0, NOW), 'closed');
        assert.equal(computeFormState({ open: true, maxResponses: 3 }, 3, NOW), 'full');
        assert.equal(computeFormState({ open: true, maxResponses: 3 }, 2, NOW), 'open');
    });
});

describe('checkAccess', () => {
    const viewer = { id: 'u1', isMember: true, roleIds: ['r1'] };

    test('cualquiera con el enlace no necesita sesión', () => {
        assert.equal(requiresLogin(ACCESS, false), false);
        assert.equal(checkAccess(ACCESS, null, null, NOW), null);
    });

    test('miembros, roles y un envío por usuario exigen sesión', () => {
        assert.equal(checkAccess({ ...ACCESS, mode: 'members' }, null, null, NOW), 'LOGIN_REQUIRED');
        assert.equal(checkAccess({ ...ACCESS, oncePerUser: true }, null, null, NOW), 'LOGIN_REQUIRED');
        assert.equal(checkAccess({ ...ACCESS, mode: 'members' }, { ...viewer, isMember: false }, null, NOW), 'NOT_MEMBER');
    });

    test('roles: allow y deny', () => {
        assert.equal(checkAccess({ ...ACCESS, roleIds: ['r9'] }, viewer, null, NOW), 'ROLE_NOT_ALLOWED');
        assert.equal(checkAccess({ ...ACCESS, roleIds: ['r1'] }, viewer, null, NOW), null);
        assert.equal(checkAccess({ ...ACCESS, roleMode: 'deny', roleIds: ['r1'] }, viewer, null, NOW), 'ROLE_NOT_ALLOWED');
    });

    test('un envío por usuario y espera entre envíos', () => {
        const last = { count: 1, lastAt: new Date('2026-12-01T11:59:00Z') };
        assert.equal(checkAccess({ ...ACCESS, oncePerUser: true }, viewer, last, NOW), 'ALREADY_SUBMITTED');
        assert.equal(checkAccess({ ...ACCESS, cooldownSeconds: 300 }, viewer, last, NOW), 'COOLDOWN');
        assert.equal(checkAccess({ ...ACCESS, cooldownSeconds: 30 }, viewer, last, NOW), null);
    });

    test('apelación de baneo: exige sesión pero no ser miembro', () => {
        assert.equal(checkAccess({ ...ACCESS, mode: 'members' }, null, null, NOW, true), 'LOGIN_REQUIRED');
        assert.equal(checkAccess({ ...ACCESS, mode: 'members' }, { id: 'u', isMember: false, roleIds: [] }, null, NOW, true), null);
    });
});

describe('validateAnswers', () => {
    const questions: RuleQuestion[] = [
        { id: 'a', type: 'short', label: 'Nombre', required: true, options: [] },
        { id: 'b', type: 'choice', label: 'Color', required: false, options: ['rojo', 'azul'] },
        { id: 'c', type: 'multiple', label: 'Roles', required: true, options: ['x', 'y', 'z'] },
        { id: 'd', type: 'paragraph', label: 'Texto', required: false, options: [] },
    ];

    test('normaliza respuestas válidas y omite las vacías opcionales', () => {
        const result = validateAnswers(questions, { a: ' Ana ', b: '', c: ['x', 'z'], extra: 'ignorada' });
        assert.ok(result.ok);
        if (result.ok) assert.deepEqual(result.answers.map((a) => [a.label, a.value]), [['Nombre', 'Ana'], ['Roles', 'x, z']]);
    });

    test('obligatorias, opciones inválidas y longitud', () => {
        const result = validateAnswers(questions, { a: '', b: 'verde', c: [] , d: 'x'.repeat(4001) });
        assert.ok(!result.ok);
        if (!result.ok) assert.deepEqual(result.errors.map((e) => e.questionId).sort(), ['a', 'b', 'c', 'd']);
        const short = validateAnswers(questions, { a: 'x'.repeat(501), c: ['x'] });
        assert.ok(!short.ok);
    });

    test('multiple rechaza opciones fuera de la lista', () => {
        assert.ok(!validateAnswers(questions, { a: 'x', c: ['x', 'hack'] }).ok);
    });
});
