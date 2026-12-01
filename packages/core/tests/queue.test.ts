import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryJobQueue } from '../src/queue/job-queue.js';
import { BullMQJobQueue } from '../src/queue/bullmq-queue.js';

describe('MemoryJobQueue', () => {
    test('registra altas y ejecuta bajo demanda', async () => {
        const queue = new MemoryJobQueue();
        const seen: unknown[] = [];
        queue.process('sweep', async (data) => { seen.push(data); });
        await queue.add('sweep', { limit: 50 }, { jobId: 'sweep', repeat: { everyMs: 1000 } });
        assert.deepEqual(queue.added, [{ name: 'sweep', data: { limit: 50 }, options: { jobId: 'sweep', repeat: { everyMs: 1000 } } }]);
        await queue.runOnce('sweep', { limit: 50 });
        assert.deepEqual(seen, [{ limit: 50 }]);
        await assert.rejects(() => queue.runOnce('otro'), /Sin handler/);
        await queue.close();
        await assert.rejects(() => queue.runOnce('sweep'), /Sin handler/);
    });
});

type JobFn = (job: { name: string; data: Record<string, unknown> }) => Promise<void>;

class FakeQueue {
    public static instances: FakeQueue[] = [];
    public readonly added: Array<{ name: string; data: unknown; options: unknown }> = [];
    public closed = false;
    public readonly queueName: string;
    public readonly options: unknown;

    public constructor(queueName: string, options: unknown) {
        this.queueName = queueName;
        this.options = options;
        FakeQueue.instances.push(this);
    }

    public async add(name: string, data: Record<string, unknown>, options: Record<string, unknown>): Promise<void> {
        this.added.push({ name, data, options });
    }

    public async close(): Promise<void> {
        this.closed = true;
    }
}

class FakeWorker {
    public static instances: FakeWorker[] = [];
    public closed = false;
    public readonly queueName: string;
    public readonly processor: JobFn;
    public readonly options: unknown;

    public constructor(queueName: string, processor: JobFn, options: unknown) {
        this.queueName = queueName;
        this.processor = processor;
        this.options = options;
        FakeWorker.instances.push(this);
    }

    public async run(name: string, data: Record<string, unknown>): Promise<void> {
        await this.processor({ name, data });
    }

    public async close(): Promise<void> {
        this.closed = true;
    }
}

describe('BullMQJobQueue', () => {
    test('mapea repeat/delay/jobId y reintentos', async () => {
        FakeQueue.instances = [];
        const queue = new BullMQJobQueue('sweeps', {} as never, { queue: FakeQueue, worker: FakeWorker });
        await queue.add('sweep', { limit: 50 }, { jobId: 'sweep', repeat: { everyMs: 60_000 } });
        await queue.add('once', {}, { delayMs: 5000 });
        const [first, second] = FakeQueue.instances[0]?.added ?? [];
        assert.deepEqual(first, {
            name: 'sweep',
            data: { limit: 50 },
            options: {
                jobId: 'sweep', delay: undefined, repeat: { every: 60_000 },
                attempts: 3, removeOnComplete: 100, removeOnFail: 1000,
            },
        });
        assert.deepEqual(second, {
            name: 'once',
            data: {},
            options: {
                jobId: undefined, delay: 5000, repeat: undefined,
                attempts: 3, removeOnComplete: 100, removeOnFail: 1000,
            },
        });
        await queue.close();
    });

    test('un worker despacha por nombre; close cierra ambos; re-procesar reabre', async () => {
        FakeWorker.instances = [];
        const queue = new BullMQJobQueue('sweeps', {} as never, { queue: FakeQueue, worker: FakeWorker });
        const seen: string[] = [];
        queue.process('a', async () => { seen.push('a'); });
        queue.process('b', async () => { seen.push('b'); });
        assert.equal(FakeWorker.instances.length, 1);
        const worker = FakeWorker.instances[0];
        if (!worker) throw new Error('sin worker');
        await worker.run('a', {});
        await worker.run('desconocido', {});
        await worker.run('b', {});
        assert.deepEqual(seen, ['a', 'b']);
        await queue.close();
        assert.equal(worker.closed, true);
        queue.process('c', async () => { seen.push('c'); });
        assert.equal(FakeWorker.instances.length, 2);
        await queue.close();
    });
});
