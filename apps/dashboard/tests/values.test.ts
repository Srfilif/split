import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { stringListToText, textToNullableNumber, textToNumber, textToStringList } from '../src/features/modules/values';

describe('values', () => {
    test('string-list ↔ textarea', () => {
        assert.equal(stringListToText(['a', 'b']), 'a\nb');
        assert.equal(stringListToText(null), '');
        assert.equal(stringListToText(['a', 7, null]), 'a');
        assert.deepEqual(textToStringList('a\nb\n\na  '), ['a', 'b', 'a']);
        assert.deepEqual(textToStringList(''), []);
    });

    test('textToNumber: vacío → undefined (se omite)', () => {
        assert.equal(textToNumber(''), undefined);
        assert.equal(textToNumber('  '), undefined);
        assert.equal(textToNumber('42'), 42);
        assert.equal(textToNumber('abc'), undefined);
    });

    test('textToNullableNumber: vacío → null (ilimitado)', () => {
        assert.equal(textToNullableNumber(''), null);
        assert.equal(textToNullableNumber('5'), 5);
        assert.equal(textToNullableNumber('abc'), null);
    });
});
