import './setup-env.js';
// Sin logs a archivo durante los tests

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { loadModule, isModuleFile } from '../src/utils/load-module.js';

describe('carga de comandos', () => {
    const commandsDir = path.join(__dirname, '..', 'src', 'commands');

    test('todos los comandos tienen estructura válida y nombres únicos', () => {
        const seen = new Map();
        let count = 0;

        for (const folder of fs.readdirSync(commandsDir)) {
            const folderPath = path.join(commandsDir, folder);
            if (!fs.statSync(folderPath).isDirectory()) continue;

            for (const file of fs.readdirSync(folderPath).filter(isModuleFile)) {
                const filePath = path.join(folderPath, file);
                // El require aquí también detecta rutas con mayúsculas/minúsculas
                // incorrectas (funcionan en Windows, rompen en Linux).
                const command = loadModule<{ data?: { name?: string }; execute?: unknown }>(filePath);
                assert.ok(command.data?.name, `${folder}/${file} no tiene data.name`);
                assert.equal(typeof command.execute, 'function', `${folder}/${file} no tiene execute()`);
                assert.ok(!seen.has(command.data.name),
                    `comando duplicado /${command.data.name} (${seen.get(command.data.name)} y ${folder}/${file})`);
                seen.set(command.data.name, `${folder}/${file}`);
                count++;
            }
        }

        assert.ok(count > 100, `se esperaban 100+ comandos, se cargaron ${count}`);
    });
});
