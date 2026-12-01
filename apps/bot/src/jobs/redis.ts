/**
 * jobs/redis.js
 * Acceso compartido a Redis y a las colas del bot (singletons perezosos).
 * Las pruebas inyectan dobles en memoria; producción usa BullMQ + ioredis.
 */
import {
    BullMQJobQueue,
    MemoryJobQueue,
    MemoryRedis,
    RedisCache,
    closeRedisConnection,
    createRedisConnection,
    devCacheFile,
    type ICache,
    type IJobQueue,
} from '@split/core';

const QUEUE_TEMBANS = 'tempbans';
const QUEUE_GIVEAWAYS = 'giveaways';

/**
 * En desarrollo sin REDIS_URL no se usa Redis: caché en memoria y colas que no ejecutan nada.
 * shortcut: los tempbans y sorteos programados no se disparan en dev; usa REDIS_URL para probarlos.
 */
function redisDisabled() {
    return !process.env.REDIS_URL && process.env.NODE_ENV !== 'production';
}

function redisUrl() {
    return process.env.REDIS_URL || 'redis://localhost:6379';
}

let cacheClient: ReturnType<typeof createRedisConnection> | null = null;
type QueueConnection = ConstructorParameters<typeof BullMQJobQueue>[1];
let queueClient: QueueConnection | null = null;
let cache: ICache | null = null;
const queues = new Map<string, IJobQueue>();

function getCache() {
    // Archivo compartido con la API: así las estadísticas del bot llegan a la landing sin Redis.
    if (!cache && redisDisabled()) cache = new RedisCache(new MemoryRedis({ file: devCacheFile() }));
    if (!cache) {
        cacheClient = createRedisConnection(redisUrl());
        cache = new RedisCache(cacheClient);
    }
    return cache;
}

function getQueue(name) {
    if (!queues.has(name) && redisDisabled()) queues.set(name, new MemoryJobQueue());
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
