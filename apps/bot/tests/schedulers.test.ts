import './setup-env.js';
// Sin logs a archivo durante los tests

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryJobQueue } from '@split/core';
import TempBanService from '../src/services/TempBanService.js';
import GiveawayService from '../src/services/giveawayService.js';

describe('tempban sweep', () => {
    test('registra job repetible y delega la pasada', async () => {
        const queue = new MemoryJobQueue();
        let passes = 0;
        TempBanService.processExpiredBans = async () => { passes += 1; };
        try {
            TempBanService.start({}, queue);
            assert.deepEqual(queue.added, [{
                name: 'tempban-sweep',
                data: {},
                options: { jobId: 'tempban-sweep', repeat: { everyMs: 60_000 } },
            }]);
            const before = passes;
            await queue.runOnce('tempban-sweep');
            assert.equal(passes, before + 1);
            TempBanService.start({}, queue);
            assert.equal(queue.added.length, 1);
        } finally {
            Reflect.deleteProperty(TempBanService, 'processExpiredBans');
            await TempBanService.stop();
        }
    });
});

describe('giveaway sweep', () => {
    test('registra job repetible y delega la pasada', async () => {
        const queue = new MemoryJobQueue();
        let passes = 0;
        GiveawayService._processExpired = async () => { passes += 1; };
        try {
            GiveawayService.startScheduler({}, queue);
            assert.deepEqual(queue.added, [{
                name: 'giveaway-sweep',
                data: {},
                options: { jobId: 'giveaway-sweep', repeat: { everyMs: 30_000 } },
            }]);
            const before = passes;
            await queue.runOnce('giveaway-sweep');
            assert.equal(passes, before + 1);
            GiveawayService.startScheduler({}, queue);
            assert.equal(queue.added.length, 1);
        } finally {
            Reflect.deleteProperty(GiveawayService, '_processExpired');
            await GiveawayService.stop();
        }
    });
});
