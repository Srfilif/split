import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildCatalog } from '../scripts/export-commands';

describe('catálogo de comandos de la landing', () => {
    const catalog = buildCatalog(path.join(__dirname, '../src/commands'));

    test('está actualizado: si falla, ejecuta `pnpm --filter @split/bot commands:export`', () => {
        const file = path.join(__dirname, '../../landing/data/commands.json');
        const committed = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
        assert.deepEqual(committed, JSON.parse(JSON.stringify(catalog)));
    });

    test('no incluye comandos internos y respeta los límites de Discord', () => {
        const commands = catalog.commands as Array<{ name: string; description: string; category: string }>;
        assert.ok(commands.length > 50);
        assert.ok(!commands.some((command) => command.category === 'owner' || command.category === 'debug'));
        for (const command of commands) {
            assert.ok(command.name.length <= 32 && command.description.length <= 100, command.name);
        }
    });
});
