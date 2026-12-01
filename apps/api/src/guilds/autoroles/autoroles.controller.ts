import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    Inject,
    Param,
    ParseIntPipe,
    Post,
    Put,
    UseGuards,
} from '@nestjs/common';
import type { PrismaAutoRolesStore, PrismaRoleMenuStore, RoleMenuData } from '@split/core';
import {
    AUTOROLE_LIMITS,
    autoRolesConfigSchema,
    autoRolesStateSchema,
    roleMenuSchema,
    roleMenuWriteSchema,
    roleMenusResponseSchema,
    zodIssuesToDetails,
} from '@split/contracts';
import { ApiException, ValidationException } from '../../common/http/api-exceptions.js';
import { Guild } from '../../auth/guild.decorator.js';
import { GuildAccessGuard } from '../../auth/guild-access.guard.js';
import type { DiscordGuildRef } from '../../auth/session.types.js';

export const AUTOROLES_STORE = Symbol('AUTOROLES_STORE');
export const ROLE_MENU_STORE = Symbol('ROLE_MENU_STORE');

function menuDto(menu: RoleMenuData): unknown {
    return roleMenuSchema.parse({
        id: menu.id,
        name: menu.name,
        channelId: menu.channelId,
        messageId: menu.messageId,
        publishedAt: menu.publishedAt?.toISOString() ?? null,
        publishRequestedAt: menu.publishRequestedAt?.toISOString() ?? null,
        publishError: menu.publishError,
        config: menu.config,
    });
}

@Controller('api/guilds/:guildId/auto-roles')
@UseGuards(GuildAccessGuard)
export class AutoRolesController {
    private readonly store: PrismaAutoRolesStore;

    public constructor(@Inject(AUTOROLES_STORE) store: PrismaAutoRolesStore) {
        this.store = store;
    }

    private async state(guildId: string): Promise<unknown> {
        return autoRolesStateSchema.parse({
            config: await this.store.getConfig(guildId),
            scheduled: await this.store.countPending(guildId),
        });
    }

    @Get()
    public get(@Guild() guild: DiscordGuildRef): Promise<unknown> {
        return this.state(guild.id);
    }

    @Put()
    public async save(@Guild() guild: DiscordGuildRef, @Body() body: unknown): Promise<unknown> {
        const parsed = autoRolesConfigSchema.safeParse(body);
        if (!parsed.success) throw new ValidationException(zodIssuesToDetails(parsed.error));
        await this.store.saveConfig(guild.id, parsed.data);
        return this.state(guild.id);
    }
}

@Controller('api/guilds/:guildId/role-menus')
@UseGuards(GuildAccessGuard)
export class RoleMenusController {
    private readonly menus: PrismaRoleMenuStore;

    public constructor(@Inject(ROLE_MENU_STORE) menus: PrismaRoleMenuStore) {
        this.menus = menus;
    }

    @Get()
    public async list(@Guild() guild: DiscordGuildRef): Promise<unknown> {
        const menus = await this.menus.list(guild.id);
        return roleMenusResponseSchema.parse({
            menus: menus.map((menu) => menuDto(menu)),
            limit: AUTOROLE_LIMITS.maxMenus,
        });
    }

    @Post()
    public async create(@Guild() guild: DiscordGuildRef, @Body() body: unknown): Promise<unknown> {
        const parsed = roleMenuWriteSchema.safeParse(body);
        if (!parsed.success) throw new ValidationException(zodIssuesToDetails(parsed.error));
        if ((await this.menus.count(guild.id)) >= AUTOROLE_LIMITS.maxMenus) {
            throw new ApiException('VALIDATION_ERROR', `Límite de ${AUTOROLE_LIMITS.maxMenus} menús alcanzado`);
        }
        return menuDto(await this.menus.create(guild.id, parsed.data.name, parsed.data.channelId, parsed.data.config));
    }

    @Put(':id')
    public async update(
        @Guild() guild: DiscordGuildRef,
        @Param('id', ParseIntPipe) id: number,
        @Body() body: unknown,
    ): Promise<unknown> {
        const parsed = roleMenuWriteSchema.safeParse(body);
        if (!parsed.success) throw new ValidationException(zodIssuesToDetails(parsed.error));
        const updated = await this.menus.update(guild.id, id, parsed.data);
        if (!updated) throw new ApiException('NOT_FOUND', 'El menú no existe');
        return menuDto(updated);
    }

    @Delete(':id')
    @HttpCode(200)
    public async remove(@Guild() guild: DiscordGuildRef, @Param('id', ParseIntPipe) id: number): Promise<unknown> {
        if (!(await this.menus.remove(guild.id, id))) throw new ApiException('NOT_FOUND', 'El menú no existe');
        return { ok: true };
    }

    @Post(':id/publish')
    @HttpCode(200)
    public async publish(@Guild() guild: DiscordGuildRef, @Param('id', ParseIntPipe) id: number): Promise<unknown> {
        if (!(await this.menus.requestPublish(guild.id, id))) throw new ApiException('NOT_FOUND', 'El menú no existe');
        return { ok: true };
    }
}
