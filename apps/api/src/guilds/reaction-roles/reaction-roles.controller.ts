import { Controller, Get, Inject, UseGuards } from '@nestjs/common';
import type { ReactionRolesModule } from '@split/core';
import { reactionRolePanelsResponseSchema } from '@split/contracts';
import { Guild } from '../../auth/guild.decorator.js';
import { GuildAccessGuard } from '../../auth/guild-access.guard.js';
import type { DiscordGuildRef } from '../../auth/session.types.js';

export const REACTION_ROLES = Symbol('REACTION_ROLES');

@Controller('api/guilds/:guildId/reaction-roles')
@UseGuards(GuildAccessGuard)
export class ReactionRolesController {
    private readonly core: ReactionRolesModule;

    public constructor(@Inject(REACTION_ROLES) core: ReactionRolesModule) {
        this.core = core;
    }

    @Get()
    public async list(@Guild() guild: DiscordGuildRef): Promise<unknown> {
        const panels = await this.core.finder.list(guild.id);
        return reactionRolePanelsResponseSchema.parse({
            panels: panels.map(({ guildId: _guildId, ...panel }) => panel),
        });
    }
}
