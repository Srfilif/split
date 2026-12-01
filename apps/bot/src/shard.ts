/**
 * Entrada de producción con sharding: un proceso gestor lanza un proceso hijo
 * (src/index) por shard. Discord exige sharding a partir de 2500 servidores.
 *
 * SHARD_COUNT: número fijo de shards; si no se define, Discord recomienda uno ('auto').
 */
import 'dotenv/config';
import path from 'path';
import { ShardingManager } from 'discord.js';
import Logger from './utils/logger.js';

const token = process.env.DISCORD_TOKEN;
if (!token) {
    Logger.error('Falta DISCORD_TOKEN');
    process.exit(1);
}

const requested = Number(process.env.SHARD_COUNT);
const totalShards = Number.isInteger(requested) && requested > 0 ? requested : 'auto';

const manager = new ShardingManager(path.join(__dirname, `index${path.extname(__filename)}`), {
    token,
    totalShards,
    respawn: true,
});

manager.on('shardCreate', (shard) => {
    Logger.info(`[Shard ${shard.id}] lanzado`);
    shard.on('death', () => Logger.error(`[Shard ${shard.id}] proceso terminado (respawn automático)`));
    shard.on('error', (err) => Logger.error(`[Shard ${shard.id}] ${err.message}`));
});

manager.spawn().catch((err) => {
    Logger.error(`No se pudieron lanzar los shards: ${err.message}`);
    process.exit(1);
});
