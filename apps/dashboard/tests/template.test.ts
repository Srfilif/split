import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { messageTemplateSchema } from '@split/contracts';
import { editableTemplate, sanitizeTemplate } from '../src/features/messages/template';

describe('editableTemplate', () => {
    test('conserva un botón recién añadido (vacío) en vez de descartar la plantilla', () => {
        const template = editableTemplate({ format: 'classic', blocks: [], buttons: [{ label: '', url: '', emoji: null }] });
        assert.equal(template.buttons.length, 1);
    });

    test('conserva una galería con una imagen vacía', () => {
        const template = editableTemplate({ format: 'components', blocks: [{ type: 'gallery', images: [{ url: '' }] }], buttons: [] });
        assert.equal(template.blocks.length, 1);
    });

    test('sin plantilla o con basura devuelve la plantilla por defecto', () => {
        assert.equal(editableTemplate(null).format, 'classic');
        assert.equal(editableTemplate('x').buttons.length, 0);
    });
});

describe('sanitizeTemplate', () => {
    test('quita botones e imágenes incompletos y el resultado pasa el esquema estricto', () => {
        const dirty = {
            format: 'components',
            blocks: [
                { type: 'text', content: 'hola' },
                { type: 'gallery', images: [{ url: '' }] },
                { type: 'gallery', images: [{ url: '' }, { url: 'https://x.test/a.png' }] },
            ],
            buttons: [
                { label: '', url: 'https://x.test' },
                { label: 'Reglas', url: '' },
                { label: 'Web', url: 'https://x.test' },
            ],
        };
        const clean = sanitizeTemplate(dirty);
        assert.equal(clean.buttons.length, 1);
        assert.equal(clean.blocks.length, 2);
        assert.ok(messageTemplateSchema.safeParse(clean).success);
    });

    test('deja pasar null y valores no objeto', () => {
        assert.equal(sanitizeTemplate(null), null);
        assert.equal(sanitizeTemplate(undefined), undefined);
    });
});
