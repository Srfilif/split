import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Garantiza que cada método de welcomeService invocado por comandos/eventos exista.
import service from '../src/services/welcomeService.js';
const files = [
    'src/commands/fun/welcome.ts',
    'src/commands/fun/goodbye.ts',
    'src/commands/debug/test-welcome.ts',
    'src/events/guildMemberAdd.ts',
    'src/events/guildMemberRemove.ts',
];

test('welcomeService expone todos los métodos que usan comandos y eventos', () => {
    const missing = new Set();
    for (const f of files) {
        const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
        for (const m of src.matchAll(/(?:welcomeService|services\.welcome)\.(\w+)\(/g)) {
            if (typeof service[m[1]] !== 'function') missing.add(`${f}: ${m[1]}`);
        }
    }
    assert.deepEqual([...missing], []);
});
