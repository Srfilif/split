import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultFormConfig, formConfigSchema, formSubmitBodySchema, formWriteSchema, parseFormConfig } from '../src/index';

describe('formConfigSchema', () => {
    test('por defecto: una pregunta corta, abierto y acceso por enlace', () => {
        const config = defaultFormConfig('FORM');
        assert.equal(config.questions.length, 1);
        assert.equal(config.access.mode, 'anyone');
        assert.equal(config.availability.open, true);
        assert.equal(config.publication.anonymous, false);
    });

    test('las apelaciones traen sus preguntas y un envío por persona', () => {
        const config = defaultFormConfig('BAN_APPEAL');
        assert.equal(config.questions.length, 2);
        assert.equal(config.access.oncePerUser, true);
    });

    test('exige al menos una pregunta y opciones en preguntas de selección', () => {
        assert.ok(!formConfigSchema.safeParse({ questions: [] }).success);
        const choice = { id: 'abcd', type: 'choice', label: 'Color', required: true, options: ['solo-una'] };
        assert.ok(!formConfigSchema.safeParse({ questions: [choice] }).success);
        assert.ok(formConfigSchema.safeParse({ questions: [{ ...choice, options: ['a', 'b'] }] }).success);
    });

    test('límites de roles, reacciones y preguntas', () => {
        const q = { id: 'abcd', label: 'x' };
        assert.ok(!formConfigSchema.safeParse({ questions: [q], publication: { reactions: Array(6).fill('👍') } }).success);
        const roles = Array(11).fill('123456789012345678');
        assert.ok(!formConfigSchema.safeParse({ questions: [q], permissions: { readerRoleIds: roles } }).success);
        const many = Array.from({ length: 26 }, (_, i) => ({ id: `q${String(i).padStart(3, '0')}`, label: 'x' }));
        assert.ok(!formConfigSchema.safeParse({ questions: many }).success);
    });

    test('ids de pregunta solo alfanuméricos en minúscula', () => {
        assert.ok(!formConfigSchema.safeParse({ questions: [{ id: 'A-b', label: 'x' }] }).success);
    });

    test('parseFormConfig tolera datos corruptos', () => {
        assert.equal(parseFormConfig({ questions: 'no' }).questions.length, 1);
    });
});

describe('formWriteSchema / formSubmitBodySchema', () => {
    test('nombre obligatorio y tipo válido', () => {
        const config = defaultFormConfig('FORM');
        assert.ok(formWriteSchema.safeParse({ name: 'Ok', config }).success);
        assert.ok(!formWriteSchema.safeParse({ name: ' ', config }).success);
        assert.ok(!formWriteSchema.safeParse({ type: 'OTRO', name: 'x', config }).success);
    });

    test('las respuestas aceptan texto o listas', () => {
        assert.ok(formSubmitBodySchema.safeParse({ answers: { a: 'x', b: ['y', 'z'] } }).success);
        assert.ok(!formSubmitBodySchema.safeParse({ answers: { a: 5 } }).success);
    });
});
