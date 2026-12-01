import { Body, Controller, Get, HttpCode, Inject, Post, Put, UseGuards } from '@nestjs/common';
import type { PrismaVerificationStore, VerificationData } from '@split/core';
import {
    DEFAULT_VERIFICATION_CONFIG,
    parseVerificationConfig,
    verificationConfigIssues,
    verificationStateSchema,
    verificationWriteSchema,
    zodIssuesToDetails,
} from '@split/contracts';
import { ApiException, ValidationException } from '../../common/http/api-exceptions.js';
import { Guild } from '../../auth/guild.decorator.js';
import { GuildAccessGuard } from '../../auth/guild-access.guard.js';
import type { DiscordGuildRef } from '../../auth/session.types.js';

export const VERIFICATION_STORE = Symbol('VERIFICATION_STORE');

function toDto(data: VerificationData | null): unknown {
    const config = data ? parseVerificationConfig(data.config) : DEFAULT_VERIFICATION_CONFIG;
    return verificationStateSchema.parse({
        config,
        messageId: data?.messageId ?? null,
        publishedAt: data?.publishedAt?.toISOString() ?? null,
        publishRequestedAt: data?.publishRequestedAt?.toISOString() ?? null,
        publishError: data?.publishError ?? null,
        issues: verificationConfigIssues(config),
    });
}

@Controller('api/guilds/:guildId/verification')
@UseGuards(GuildAccessGuard)
export class VerificationController {
    private readonly store: PrismaVerificationStore;

    public constructor(@Inject(VERIFICATION_STORE) store: PrismaVerificationStore) {
        this.store = store;
    }

    @Get()
    public async get(@Guild() guild: DiscordGuildRef): Promise<unknown> {
        return toDto(await this.store.get(guild.id));
    }

    @Put()
    public async save(@Guild() guild: DiscordGuildRef, @Body() body: unknown): Promise<unknown> {
        const parsed = verificationWriteSchema.safeParse(body);
        if (!parsed.success) throw new ValidationException(zodIssuesToDetails(parsed.error));
        // Activar una configuración que no puede funcionar dejaría a los nuevos miembros sin forma de verificarse.
        const issues = verificationConfigIssues(parsed.data);
        if (parsed.data.enabled && issues.length > 0)
            throw new ValidationException(
                issues.map((message) => ({ path: 'config', message })),
                issues[0],
            );
        return toDto(await this.store.save(guild.id, parsed.data));
    }

    /** Pide al bot (re)publicar el panel; lo hace en su siguiente barrido. */
    @Post('publish')
    @HttpCode(200)
    public async publish(@Guild() guild: DiscordGuildRef): Promise<unknown> {
        if (!(await this.store.requestPublish(guild.id))) {
            throw new ApiException('VALIDATION_ERROR', 'Guarda la configuración antes de publicar el panel.');
        }
        return { ok: true };
    }
}
