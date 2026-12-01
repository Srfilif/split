/**
 * jobs/redis.js
 * Acceso compartido a Redis y a las colas del bot (singletons perezosos).
 * Las pruebas inyectan dobles en memoria; producción usa BullMQ + ioredis.
 */
const { BullMQJobQueue, RedisCache, closeRedisConnection, createRedisConnection } = require('@split/core');

const QUEUE_TEMBANS = 'tempbans';
const QUEUE_GIVEAWAYS = 'giveaways';

function redisUrl() {
    return process.env.REDIS_URL || 'redis://localhost:6379';
}

let cacheClient = null;
let queueClient = null;
let cache = null;
const queues = new Map();

function getCache() {
    if (!cache) {
        cacheClient = createRedisConnection(redisUrl());
        cache = new RedisCache(cacheClient);
    }
    return cache;
}

function getQueue(name) {
    if (!queues.has(name)) {
        if (!queueClient) queueClient = createRedisConnection(redisUrl());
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

module.exports = { QUEUE_TEMBANS, QUEUE_GIVEAWAYS, getCache, getQueue, closeJobs, redisUrl };
