/**
 * Puerto de colas de trabajos (sweeps repetibles, diferidos puntuales).
 */
export interface RepeatOptions {
    everyMs: number;
}

export interface JobOptions {
    jobId?: string;
    delayMs?: number;
    repeat?: RepeatOptions;
}

export type JobHandler = (data: Record<string, unknown>) => Promise<void>;

export interface IJobQueue {
    add(name: string, data: Record<string, unknown>, options?: JobOptions): Promise<void>;
    process(name: string, handler: JobHandler): void;
    close(): Promise<void>;
}

export interface RecordedJob {
    name: string;
    data: Record<string, unknown>;
    options: JobOptions;
}

/**
 * Doble en memoria: registra altas y ejecuta bajo demanda (sin timers,
 * determinista). La semántica de planificación vive en BullMQ.
 */
export class MemoryJobQueue implements IJobQueue {
    public readonly added: RecordedJob[] = [];
    private readonly handlers = new Map<string, JobHandler>();

    public async add(name: string, data: Record<string, unknown>, options: JobOptions = {}): Promise<void> {
        this.added.push({ name, data, options });
    }

    public process(name: string, handler: JobHandler): void {
        this.handlers.set(name, handler);
    }

    public async runOnce(name: string, data: Record<string, unknown> = {}): Promise<void> {
        const handler = this.handlers.get(name);
        if (!handler) throw new Error(`Sin handler para el job "${name}"`);
        await handler(data);
    }

    public async close(): Promise<void> {
        this.handlers.clear();
    }
}
