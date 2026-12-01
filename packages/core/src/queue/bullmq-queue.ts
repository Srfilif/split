import { Queue, Worker } from 'bullmq';
import type { Redis } from 'ioredis';
import type { IJobQueue, JobHandler, JobOptions } from './job-queue.js';

interface QueueLike {
    add(name: string, data: Record<string, unknown>, options: Record<string, unknown>): Promise<unknown>;
    close(): Promise<void>;
}

interface WorkerLike {
    close(): Promise<void>;
}

export interface BullMQDeps {
    queue?: new (name: string, options: { connection: Redis }) => QueueLike;
    worker?: new (
        name: string,
        processor: (job: { name: string; data: Record<string, unknown> }) => Promise<void>,
        options: { connection: Redis },
    ) => WorkerLike;
}

/**
 * IJobQueue sobre BullMQ. Un worker por cola despacha por nombre de job.
 * close() cierra worker y cola, pero NUNCA la conexión (es compartida:
 * la cierra quien la creó).
 */
export class BullMQJobQueue implements IJobQueue {
    private readonly queueName: string;
    private readonly connection: Redis;
    private readonly deps: Required<BullMQDeps>;
    private readonly handlers = new Map<string, JobHandler>();
    private queue: QueueLike | null = null;
    private worker: WorkerLike | null = null;
    private closed = false;

    public constructor(queueName: string, connection: Redis, deps: BullMQDeps = {}) {
        this.queueName = queueName;
        this.connection = connection;
        this.deps = { queue: deps.queue ?? Queue, worker: deps.worker ?? Worker };
    }

    public async add(name: string, data: Record<string, unknown>, options: JobOptions = {}): Promise<void> {
        if (!this.queue) {
            this.queue = new this.deps.queue(this.queueName, { connection: this.connection });
        }
        await this.queue.add(name, data, {
            jobId: options.jobId,
            delay: options.delayMs,
            repeat: options.repeat ? { every: options.repeat.everyMs } : undefined,
            attempts: 3,
            removeOnComplete: 100,
            removeOnFail: 1000,
        });
    }

    public process(name: string, handler: JobHandler): void {
        this.handlers.set(name, handler);
        if (!this.worker || this.closed) {
            this.worker = new this.deps.worker(
                this.queueName,
                async (job) => {
                    await this.handlers.get(job.name)?.(job.data);
                },
                { connection: this.connection },
            );
            this.closed = false;
        }
    }

    public async close(): Promise<void> {
        this.closed = true;
        await this.worker?.close();
        await this.queue?.close();
        this.worker = null;
        this.queue = null;
    }
}
