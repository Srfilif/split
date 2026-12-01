/**
 * jobs/redis.js
 * Acceso compartido a Redis y a las colas del bot (singletons perezosos).
 * Las pruebas inyectan dobles en memoria; producción usa BullMQ + ioredis.
 */
import { BullMQJobQueue, RedisCache, closeRedisConnection, createRedisConnection } from '@split/core';

const QUEUE_TEMBANS = 'tempbans';
const QUEUE_GIVEAWAYS = 'giveaways';

function redisUrl() {
    return process.env.REDIS_URL || 'redis://localhost:6379';
}

let cacheClient: ReturnType<typeof createRedisConnection> | null = null;
type QueueConnection = ConstructorParameters<typeof BullMQJobQueue>[1];
let queueClient: QueueConnection | null = null;
let cache: RedisCache | null = null;
const queues = new Map<string, BullMQJobQueue>();

function getCache() {
    if (!cache) {
        cacheClient = createRedisConnection(redisUrl());
        cache = new RedisCache(cacheClient);
    }
    return cache;
}

function getQueue(name) {
    if (!queues.has(name)) {
        if (!queueClient) queueClient = createRedisConnection(redisUrl()) as unknown as QueueConnection;
        queues.set(name, new BullMQJobQueue(name, queueClient));
    }
    return queues.get(name);
}

async function closeJobs() {
    for (const queue of queues.values()) {
        await queue.close();
    }
    queues.clear();
    if (cacheClient) await closeRedisConnection(cacheClient);
    if (queueClient) await closeRedisConnection(queueClient);
    cacheClient = null;
    queueClient = null;
    cache = null;
}

export default { QUEUE_TEMBANS, QUEUE_GIVEAWAYS, getCache, getQueue, closeJobs, redisUrl };
