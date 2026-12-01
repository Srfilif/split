// Sin logs a archivo durante los tests
process.env.LOG_TO_FILE = 'false';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

describe('carga de comandos', () => {
    const commandsDir = path.join(__dirname, '..', 'src', 'commands');

    test('todos los comandos tienen estructura válida y nombres únicos', () => {
        const seen = new Map();
        let count = 0;

        for (const folder of fs.readdirSync(commandsDir)) {
            const folderPath = path.join(commandsDir, folder);
            if (!fs.statSync(folderPath).isDirectory()) continue;

            for (const file of fs.readdirSync(folderPath).filter(f => f.endsWith('.js'))) {
                const filePath = path.join(folderPath, file);
                // El require aquí también detecta rutas con mayúsculas/minúsculas
                // incorrectas (funcionan en Windows, rompen en Linux).
                const command = require(filePath);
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
