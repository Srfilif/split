import { Body, Controller, Get, Inject, Param, Put, UseGuards } from '@nestjs/common';
import { getModuleReadSchema, getModuleWriteSchema, zodIssuesToDetails } from '@split/contracts';
import { ModuleNotFoundException, ValidationException } from '../common/http/api-exceptions.js';
import { Guild } from '../auth/guild.decorator.js';
import { GuildAccessGuard } from '../auth/guild-access.guard.js';
import type { DiscordGuildRef } from '../auth/session.types.js';
import { ModuleRegistry } from './module-registry.js';

@Controller('api/guilds/:guildId')
@UseGuards(GuildAccessGuard)
export class ModuleConfigController {
    private readonly registry: ModuleRegistry;

    public constructor(@Inject(ModuleRegistry) registry: ModuleRegistry) {
        this.registry = registry;
    }

    @Get(':module')
    public async get(@Guild() guild: DiscordGuildRef, @Param('module') moduleId: string): Promise<unknown> {
        const handler = this.registry.get(moduleId);
        const schema = getModuleReadSchema(moduleId);
        if (!handler || !schema) throw new ModuleNotFoundException();
        return { module: moduleId, config: schema.parse(await handler.read(guild.id)) };
    }

    @Put(':module')
    public async put(
        @Guild() guild: DiscordGuildRef,
        @Param('module') moduleId: string,
        @Body() body: unknown,
    ): Promise<unknown> {
        const handler = this.registry.get(moduleId);
        const schema = getModuleWriteSchema(moduleId);
        if (!handler || !schema) throw new ModuleNotFoundException();
        const parsed = schema.safeParse(body);
        if (!parsed.success) throw new ValidationException(zodIssuesToDetails(parsed.error));
        return { module: moduleId, config: await handler.write(guild.id, parsed.data) };
    }
}
