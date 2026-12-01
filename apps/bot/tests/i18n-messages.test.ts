import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { missingKeys } from '@split/core';
import { en, es, t } from '../src/i18n/messages.js';

describe('catálogos de mensajes', () => {
    test('en y es tienen exactamente las mismas claves', () => {
        assert.deepEqual(missingKeys(es, en), []);
        assert.deepEqual(missingKeys(en, es), []);
    });

    test('t interpola y cambia de idioma', () => {
        assert.equal(t('es', 'customcommand.list_title', { count: 3 }), 'Comandos personalizados (3)');
        assert.equal(t('en', 'customcommand.list_title', { count: 3 }), 'Custom commands (3)');
    });
});
