import {
    Body,
    Controller,
    Delete,
    Get,
    Header,
    HttpCode,
    Inject,
    Param,
    Post,
    Put,
    Query,
    UseGuards,
} from '@nestjs/common';
import { computeFormState } from '@split/core';
import type { FormData, PrismaFormStore, SubmissionData } from '@split/core';
import {
    FORM_LIMITS,
    defaultFormConfig,
    formSchema,
    formSubmissionsResponseSchema,
    formWriteSchema,
    formsResponseSchema,
    parseFormConfig,
    zodIssuesToDetails,
} from '@split/contracts';
import type { FormType } from '@split/contracts';
import { ApiException, ValidationException } from '../common/http/api-exceptions.js';
import { Guild } from '../auth/guild.decorator.js';
import { GuildAccessGuard } from '../auth/guild-access.guard.js';
import type { DiscordGuildRef } from '../auth/session.types.js';

export const FORM_STORE = Symbol('FORM_STORE');

const PAGE_SIZE = 25;
const EXPORT_MAX = 10_000;

function toDto(form: FormData): unknown {
    const config = parseFormConfig(form.config, form.type as FormType);
    return formSchema.parse({
        id: form.id,
        type: form.type,
        name: form.name,
        createdAt: form.createdAt.toISOString(),
        submissions: form.submissions,
        state: computeFormState(config.availability, form.submissions, new Date()),
        config,
    });
}

function submissionDto(row: SubmissionData): unknown {
    return {
        id: row.id,
        userId: row.userId,
        username: row.username,
        answers: row.answers,
        status: row.status,
        createdAt: row.createdAt.toISOString(),
        posted: row.postedAt !== null,
        postError: row.postError,
    };
}

/** Una celda CSV: comillas escapadas y sin fórmulas (=, +, -, @ al inicio) que Excel ejecutaría. */
export function csvCell(value: string): string {
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
}

@Controller('api/guilds/:guildId/forms')
@UseGuards(GuildAccessGuard)
export class FormsAdminController {
    private readonly store: PrismaFormStore;

    public constructor(@Inject(FORM_STORE) store: PrismaFormStore) {
        this.store = store;
    }

    @Get()
    public async list(@Guild() guild: DiscordGuildRef): Promise<unknown> {
        const forms = await this.store.list(guild.id);
        return formsResponseSchema.parse({ forms: forms.map((form) => toDto(form)), limit: FORM_LIMITS.maxPerGuild });
    }

    /** Valores iniciales para un formulario nuevo del tipo indicado. */
    @Get('defaults/:type')
    public defaults(@Param('type') type: string): unknown {
        const kind: FormType = type === 'BAN_APPEAL' ? 'BAN_APPEAL' : 'FORM';
        return { type: kind, name: '', config: defaultFormConfig(kind) };
    }

    @Post()
    public async create(@Guild() guild: DiscordGuildRef, @Body() body: unknown): Promise<unknown> {
        const parsed = formWriteSchema.safeParse(body);
        if (!parsed.success) throw new ValidationException(zodIssuesToDetails(parsed.error));
        if ((await this.store.count(guild.id)) >= FORM_LIMITS.maxPerGuild) {
            throw new ApiException('VALIDATION_ERROR', `Límite de ${FORM_LIMITS.maxPerGuild} formularios alcanzado`);
        }
        const created = await this.store.create(guild.id, parsed.data.type, parsed.data.name, parsed.data.config);
        return toDto(created);
    }

    @Put(':id')
    public async update(
        @Guild() guild: DiscordGuildRef,
        @Param('id') id: string,
        @Body() body: unknown,
    ): Promise<unknown> {
        const parsed = formWriteSchema.safeParse(body);
        if (!parsed.success) throw new ValidationException(zodIssuesToDetails(parsed.error));
        const updated = await this.store.update(guild.id, id, { name: parsed.data.name, config: parsed.data.config });
        if (!updated) throw new ApiException('NOT_FOUND', 'El formulario no existe');
        return toDto(updated);
    }

    @Delete(':id')
    @HttpCode(200)
    public async remove(@Guild() guild: DiscordGuildRef, @Param('id') id: string): Promise<unknown> {
        if (!(await this.store.remove(guild.id, id))) throw new ApiException('NOT_FOUND', 'El formulario no existe');
        return { ok: true };
    }

    @Get(':id/submissions')
    public async submissions(
        @Guild() guild: DiscordGuildRef,
        @Param('id') id: string,
        @Query('page') page?: string,
    ): Promise<unknown> {
        if (!(await this.store.get(guild.id, id))) throw new ApiException('NOT_FOUND', 'El formulario no existe');
        const number = Math.max(1, Number.parseInt(page ?? '1', 10) || 1);
        const { rows, total } = await this.store.listSubmissions(guild.id, id, PAGE_SIZE, (number - 1) * PAGE_SIZE);
        return formSubmissionsResponseSchema.parse({ submissions: rows.map((row) => submissionDto(row)), total });
    }

    @Delete(':id/submissions/:submissionId')
    @HttpCode(200)
    public async removeSubmission(
        @Guild() guild: DiscordGuildRef,
        @Param('id') id: string,
        @Param('submissionId') submissionId: string,
    ): Promise<unknown> {
        const removed = await this.store.removeSubmission(guild.id, id, Number.parseInt(submissionId, 10));
        if (!removed) throw new ApiException('NOT_FOUND', 'El envío no existe');
        return { ok: true };
    }

    @Get(':id/export')
    @Header('Content-Type', 'text/csv; charset=utf-8')
    @Header('Content-Disposition', 'attachment; filename="respuestas.csv"')
    public async export(@Guild() guild: DiscordGuildRef, @Param('id') id: string): Promise<string> {
        const form = await this.store.get(guild.id, id);
        if (!form) throw new ApiException('NOT_FOUND', 'El formulario no existe');
        const config = parseFormConfig(form.config, form.type as FormType);
        const labels = config.questions.map((question) => question.label);
        const { rows } = await this.store.listSubmissions(guild.id, id, EXPORT_MAX, 0);
        const lines = [['ID', 'Fecha', 'Usuario', 'ID de usuario', 'Estado', ...labels].map(csvCell).join(',')];
        for (const row of rows) {
            const byLabel = new Map(row.answers.map((answer) => [answer.label, answer.value]));
            lines.push(
                [
                    String(row.id),
                    row.createdAt.toISOString(),
                    row.username ?? '',
                    row.userId ?? '',
                    row.status ?? '',
                    ...labels.map((label) => byLabel.get(label) ?? ''),
                ]
                    .map(csvCell)
                    .join(','),
            );
        }
        return lines.join('\r\n');
    }
}
