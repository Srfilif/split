import { Module } from '@nestjs/common';
import { BOT_STATS, RedisBotStatsProvider } from './bot-stats.js';
import { COMMAND_CATALOG, RedisCommandCatalog } from './command-catalog.js';
import { PublicController } from './public.controller.js';

@Module({
    controllers: [PublicController],
    providers: [
        { provide: BOT_STATS, useClass: RedisBotStatsProvider },
        { provide: COMMAND_CATALOG, useClass: RedisCommandCatalog },
    ],
})
export class PublicModule {}
