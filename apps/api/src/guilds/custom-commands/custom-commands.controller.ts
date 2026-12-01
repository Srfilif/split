import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { CustomCommandsModule } from '@split/core';
import { MAX_COMMANDS_PER_GUILD } from '@split/core';
import {
    createCustomCommandBodySchema,
    customCommandSchema,
    customCommandsResponseSchema,
    zodIssuesToDetails,
} from '@split/contracts';
import { ApiException, ValidationException } from '../../common/http/api-exceptions.js';
import { Guild } from '../../auth/guild.decorator.js';
import { GuildAccessGuard } from '../../auth/guild-access.guard.js';
import type { AuthedRequest } from '../../auth/session.guard.js';
import type { DiscordGuildRef } from '../../auth/session.types.js';

export const CUSTOM_COMMANDS = Symbol('CUSTOM_COMMANDS');

const MESSAGES: Record<string, string> = {
    INVALID_NAME: 'Nombre inválido: usa 1-32 caracteres entre a-z, 0-9, _ o -',
    RESERVED_NAME: 'Ese nombre está reservado',
    EMPTY_RESPONSE: 'La respuesta no puede estar vacía',
    RESPONSE_TOO_LONG: 'La respuesta supera los 2000 caracteres',
    LIMIT_REACHED: `Límite de ${MAX_COMMANDS_PER_GUILD} comandos alcanzado`,
    ALREADY_EXISTS: 'Ya existe un comando con ese nombre',
    NOT_FOUND: 'No existe un comando con ese nombre',
};

@Controller('api/guilds/:guildId/custom-commands')
@UseGuards(GuildAccessGuard)
export class CustomCommandsController {
    private readonly core: CustomCommandsModule;

    public constructor(@Inject(CUSTOM_COMMANDS) core: CustomCommandsModule) {
        this.core = core;
    }

    @Get()
    public async list(@Guild() guild: DiscordGuildRef): Promise<unknown> {
        const commands = await this.core.finder.list(guild.id);
        return customCommandsResponseSchema.parse({ commands, limit: MAX_COMMANDS_PER_GUILD });
    }

    @Post()
    public async create(
        @Guild() guild: DiscordGuildRef,
        @Body() body: unknown,
        @Req() req: AuthedRequest,
    ): Promise<unknown> {
        const parsed = createCustomCommandBodySchema.safeParse(body);
        if (!parsed.success) throw new ValidationException(zodIssuesToDetails(parsed.error));
        const result = await this.core.create.execute({
            guildId: guild.id,
            name: parsed.data.name,
            response: parsed.data.response,
            createdBy: req.authSession?.user.id ?? 'dashboard',
        });
        if (!result.ok) {
            throw new ApiException('VALIDATION_ERROR', MESSAGES[result.error] ?? result.error, {
                details: result.error,
            });
        }
        return customCommandSchema.parse(result.value);
    }

    @Delete(':name')
    @HttpCode(200)
    public async remove(@Guild() guild: DiscordGuildRef, @Param('name') name: string): Promise<unknown> {
        const result = await this.core.remove.execute({ guildId: guild.id, name });
        if (!result.ok) {
            throw new ApiException(
                result.error === 'NOT_FOUND' ? 'NOT_FOUND' : 'VALIDATION_ERROR',
                MESSAGES[result.error] ?? result.error,
            );
        }
        return { ok: true };
    }
}
