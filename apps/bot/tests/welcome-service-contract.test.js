const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Garantiza que cada método de welcomeService invocado por comandos/eventos exista.
const service = require('../src/services/welcomeService');
const files = [
    'src/commands/fun/welcome.js',
    'src/commands/fun/goodbye.js',
    'src/commands/debug/test-welcome.js',
    'src/events/guildMemberAdd.js',
    'src/events/guildMemberRemove.js',
];

test('welcomeService expone todos los métodos que usan comandos y eventos', () => {
    const missing = new Set();
    for (const f of files) {
        const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
        for (const m of src.matchAll(/(?:welcomeService|services\.welcome)\.(\w+)/g)) {
            if (typeof service[m[1]] !== 'function') missing.add(`${f}: ${m[1]}`);
        }
    }
    assert.deepEqual([...missing], []);
});
