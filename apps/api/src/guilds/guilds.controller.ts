import { Controller, Get, Inject, Req, UseGuards } from '@nestjs/common';
import { guildsResponseSchema, overviewResponseSchema } from '@split/contracts';
import { UnauthorizedApiException } from '../common/http/api-exceptions.js';
import { AuthService } from '../auth/auth.service.js';
import type { BotPresence } from '../auth/bot-presence.js';
import { BOT_PRESENCE } from '../auth/bot-presence.js';
import { Guild } from '../auth/guild.decorator.js';
import { GuildAccessGuard } from '../auth/guild-access.guard.js';
import { SessionGuard } from '../auth/session.guard.js';
import type { AuthedRequest } from '../auth/session.guard.js';
import type { DiscordGuildRef } from '../auth/session.types.js';
import type { GuildStructureProvider } from './guild-structure.js';
import { GUILD_STRUCTURE } from './guild-structure.js';
import { ModuleRegistry } from './module-registry.js';

@Controller('api/guilds')
export class GuildsController {
    private readonly auth: AuthService;
    private readonly presence: BotPresence;
    private readonly registry: ModuleRegistry;
    private readonly structure: GuildStructureProvider;

    public constructor(
        @Inject(AuthService) auth: AuthService,
        @Inject(BOT_PRESENCE) presence: BotPresence,
        @Inject(ModuleRegistry) registry: ModuleRegistry,
        @Inject(GUILD_STRUCTURE) structure: GuildStructureProvider,
    ) {
        this.auth = auth;
        this.presence = presence;
        this.registry = registry;
        this.structure = structure;
    }

    @Get()
    @UseGuards(SessionGuard)
    public async list(@Req() req: AuthedRequest): Promise<unknown> {
        const session = req.authSession;
        const sid = req.authSid;
        if (!session || !sid) throw new UnauthorizedApiException();
        const manageable = await this.auth.listManageableGuilds(sid, session);
        const guilds = [];
        for (const guild of manageable) {
            guilds.push({
                id: guild.id,
                name: guild.name,
                icon: guild.icon,
                owner: guild.owner,
                botIn: await this.presence.isBotInGuild(guild.id),
            });
        }
        guilds.sort((a, b) => Number(b.botIn) - Number(a.botIn));
        return guildsResponseSchema.parse({ guilds });
    }

    @Get(':guildId/overview')
    @UseGuards(GuildAccessGuard)
    public async overview(@Guild() guild: DiscordGuildRef): Promise<unknown> {
        const [structure, configs] = await Promise.all([
            this.structure.getStructure(guild.id),
            this.registry.readAll(guild.id),
        ]);
        return overviewResponseSchema.parse({
            guild: { id: guild.id, name: guild.name, icon: guild.icon, memberCount: structure.memberCount },
            structure: { channels: structure.channels, categories: structure.categories, roles: structure.roles },
            configs,
        });
    }
}
