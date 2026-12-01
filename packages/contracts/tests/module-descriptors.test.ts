import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MODULE_DESCRIPTORS, publicSchemaSchema } from '../src/index.js';

describe('MODULE_DESCRIPTORS (fuente para GET /api/modules)', () => {
    test('coincide con el fixture capturado del bot', () => {
        const raw = fs.readFileSync(path.join(__dirname, 'fixtures', 'public-schema.json'), 'utf8');
        assert.deepEqual(MODULE_DESCRIPTORS, publicSchemaSchema.parse(JSON.parse(raw)));
    });
});
