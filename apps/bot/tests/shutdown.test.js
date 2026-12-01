// Sin logs a archivo durante los tests (el Logger lo lee al importarse)
process.env.LOG_TO_FILE = 'false';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { createShutdownHandler } = require('../src/shutdown');

function harness(steps) {
    const infos = [];
    const errors = [];
    const exits = [];
    let closed = 0;
    const shutdown = createShutdownHandler({
        steps,
        logger: {
            info: (message) => { infos.push(message); },
            error: (message) => { errors.push(message); },
        },
        exit: (code) => { exits.push(code); },
        closeLogger: () => { closed += 1; },
    });
    return { shutdown, infos, errors, exits, getClosed: () => closed };
}

describe('createShutdownHandler', () => {
    test('ejecuta los pasos en orden, cierra y sale con 0', async () => {
        const order = [];
        const { shutdown, infos, errors, exits, getClosed } = harness([
            { name: 'a', run: async () => { order.push('a'); } },
            { name: 'b', run: () => { order.push('b'); } },
        ]);
        await shutdown('SIGTERM');
        assert.deepEqual(order, ['a', 'b']);
        assert.deepEqual(errors, []);
        assert.equal(getClosed(), 1);
        assert.deepEqual(exits, [0]);
        assert.ok(infos[0].includes('SIGTERM'));
    });

    test('un paso que falla no aborta los siguientes', async () => {
        const order = [];
        const { shutdown, errors, exits } = harness([
            { name: 'falla', run: async () => { throw new Error('boom'); } },
            { name: 'sigue', run: async () => { order.push('sigue'); } },
        ]);
        await shutdown('SIGINT');
        assert.deepEqual(order, ['sigue']);
        assert.equal(errors.length, 1);
        assert.ok(errors[0].includes('falla'));
        assert.ok(errors[0].includes('boom'));
        assert.deepEqual(exits, [0]);
    });

    test('una segunda señal fuerza la salida con 1', async () => {
        let release;
        const gate = new Promise((resolve) => { release = resolve; });
        const { shutdown, exits } = harness([
            { name: 'lento', run: () => gate },
        ]);
        const first = shutdown('SIGTERM');
        await shutdown('SIGTERM');
        assert.deepEqual(exits, [1]);
        release();
        await first;
        assert.deepEqual(exits, [1, 0]);
    });
});
