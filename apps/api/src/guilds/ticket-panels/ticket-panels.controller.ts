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
import type { PrismaTicketPanelStore, TicketPanelData } from '@split/core';
import {
    TICKET_LIMITS,
    ticketPanelSchema,
    ticketPanelWriteSchema,
    ticketPanelsResponseSchema,
    zodIssuesToDetails,
} from '@split/contracts';
import { ApiException, ValidationException } from '../../common/http/api-exceptions.js';
import { Guild } from '../../auth/guild.decorator.js';
import { GuildAccessGuard } from '../../auth/guild-access.guard.js';
import type { DiscordGuildRef } from '../../auth/session.types.js';

export const TICKET_PANELS = Symbol('TICKET_PANELS');

function toDto(panel: TicketPanelData): unknown {
    return ticketPanelSchema.parse({
        id: panel.id,
        name: panel.name,
        channelId: panel.channelId,
        messageId: panel.messageId,
        publishedAt: panel.publishedAt?.toISOString() ?? null,
        publishRequestedAt: panel.publishRequestedAt?.toISOString() ?? null,
        publishError: panel.publishError,
        openTickets: panel.openTickets,
        config: panel.config,
    });
}

@Controller('api/guilds/:guildId/ticket-panels')
@UseGuards(GuildAccessGuard)
export class TicketPanelsController {
    private readonly panels: PrismaTicketPanelStore;

    public constructor(@Inject(TICKET_PANELS) panels: PrismaTicketPanelStore) {
        this.panels = panels;
    }

    @Get()
    public async list(@Guild() guild: DiscordGuildRef): Promise<unknown> {
        const panels = await this.panels.list(guild.id);
        return ticketPanelsResponseSchema.parse({
            panels: panels.map((panel) => toDto(panel)),
            limit: TICKET_LIMITS.maxPanels,
        });
    }

    @Post()
    public async create(@Guild() guild: DiscordGuildRef, @Body() body: unknown): Promise<unknown> {
        const parsed = ticketPanelWriteSchema.safeParse(body);
        if (!parsed.success) throw new ValidationException(zodIssuesToDetails(parsed.error));
        if ((await this.panels.count(guild.id)) >= TICKET_LIMITS.maxPanels) {
            throw new ApiException('VALIDATION_ERROR', `Límite de ${TICKET_LIMITS.maxPanels} paneles alcanzado`);
        }
        const created = await this.panels.create(guild.id, parsed.data.name, parsed.data.channelId, parsed.data.config);
        return toDto(created);
    }

    @Put(':id')
    public async update(
        @Guild() guild: DiscordGuildRef,
        @Param('id', ParseIntPipe) id: number,
        @Body() body: unknown,
    ): Promise<unknown> {
        const parsed = ticketPanelWriteSchema.safeParse(body);
        if (!parsed.success) throw new ValidationException(zodIssuesToDetails(parsed.error));
        const updated = await this.panels.update(guild.id, id, parsed.data);
        if (!updated) throw new ApiException('NOT_FOUND', 'El panel no existe');
        return toDto(updated);
    }

    @Delete(':id')
    @HttpCode(200)
    public async remove(@Guild() guild: DiscordGuildRef, @Param('id', ParseIntPipe) id: number): Promise<unknown> {
        if (!(await this.panels.remove(guild.id, id))) throw new ApiException('NOT_FOUND', 'El panel no existe');
        return { ok: true };
    }

    /** Pide al bot que (re)publique el panel; lo hace en su siguiente barrido. */
    @Post(':id/publish')
    @HttpCode(200)
    public async publish(@Guild() guild: DiscordGuildRef, @Param('id', ParseIntPipe) id: number): Promise<unknown> {
        if (!(await this.panels.requestPublish(guild.id, id)))
            throw new ApiException('NOT_FOUND', 'El panel no existe');
        return { ok: true };
    }
}
