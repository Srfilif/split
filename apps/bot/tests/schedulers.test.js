// Sin logs a archivo durante los tests
process.env.LOG_TO_FILE = 'false';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { MemoryJobQueue } = require('@split/core');
const TempBanService = require('../src/services/TempBanService');
const GiveawayService = require('../src/services/giveawayService');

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
            delete TempBanService.processExpiredBans;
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
            delete GiveawayService._processExpired;
            await GiveawayService.stop();
        }
    });
});
