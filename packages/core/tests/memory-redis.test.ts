import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MemoryRedis } from '../src/cache/memory-redis.js';

describe('MemoryRedis con archivo compartido', () => {
    const file = path.join(os.tmpdir(), `split-test-cache-${process.pid}.json`);

    test('dos instancias (como el bot y la API) ven las mismas claves', async () => {
        fs.rmSync(file, { force: true });
        const bot = new MemoryRedis({ file });
        const api = new MemoryRedis({ file });
        assert.equal(await api.get('stats'), null);
        await bot.setex('stats', 60, '{"guilds":3}');
        assert.equal(await api.get('stats'), '{"guilds":3}');
        await api.del('stats');
        assert.equal(await bot.get('stats'), null);
        fs.rmSync(file, { force: true });
    });

    test('las claves caducadas no se devuelven y sin archivo funciona en memoria', async () => {
        const solo = new MemoryRedis();
        await solo.setex('k', 0, 'v');
        assert.equal(await solo.get('k'), null);
        await solo.set('a', '1');
        assert.equal(await solo.getdel('a'), '1');
        assert.equal(await solo.get('a'), null);
    });

    test('un archivo corrupto no rompe nada', async () => {
        fs.writeFileSync(file, '{no es json');
        const redis = new MemoryRedis({ file });
        assert.equal(await redis.get('x'), null);
        await redis.set('x', 'ok');
        assert.equal(await new MemoryRedis({ file }).get('x'), 'ok');
        fs.rmSync(file, { force: true });
    });
});
