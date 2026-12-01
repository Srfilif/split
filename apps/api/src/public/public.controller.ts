import { Controller, Get, Inject } from '@nestjs/common';
import { publicCommandsSchema, publicMetaSchema, publicStatsSchema } from '@split/contracts';
import type { ApiConfig } from '@split/config';
import { API_CONFIG } from '../api-config.js';
import type { BotStatsProvider } from './bot-stats.js';
import { BOT_STATS } from './bot-stats.js';
import type { CommandCatalog } from './command-catalog.js';
import { COMMAND_CATALOG } from './command-catalog.js';

/**
 * Permisos mínimos que pide la invitación (en lugar de Administrador): ver y escribir, embeds y adjuntos,
 * reacciones, moderación (kick/ban/timeout/mensajes), roles y canales, auditoría, voz e invitaciones.
 */
const BOT_PERMISSIONS = '1374810402038';

@Controller('api/public')
export class PublicController {
    private readonly config: ApiConfig;
    private readonly botStats: BotStatsProvider;
    private readonly catalog: CommandCatalog;

    public constructor(
        @Inject(API_CONFIG) config: ApiConfig,
        @Inject(BOT_STATS) botStats: BotStatsProvider,
        @Inject(COMMAND_CATALOG) catalog: CommandCatalog,
    ) {
        this.config = config;
        this.botStats = botStats;
        this.catalog = catalog;
    }

    @Get('meta')
    public meta(): unknown {
        const clientId = this.config.DISCORD_CLIENT_ID;
        return publicMetaSchema.parse({
            clientId,
            authEnabled: clientId.length > 0 && this.config.DISCORD_CLIENT_SECRET.length > 0,
            inviteUrl:
                clientId.length > 0
                    ? `https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=${BOT_PERMISSIONS}&scope=bot%20applications.commands`
                    : null,
        });
    }

    @Get('stats')
    public async stats(): Promise<unknown> {
        return publicStatsSchema.parse(await this.botStats.getStats());
    }

    @Get('commands')
    public async commands(): Promise<unknown> {
        return publicCommandsSchema.parse({ categories: await this.catalog.getCategories() });
    }
}
