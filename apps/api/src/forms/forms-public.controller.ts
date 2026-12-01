import { Body, Controller, Get, HttpCode, Inject, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { PrismaFormStore, RuleQuestion, Viewer } from '@split/core';
import { checkAccess, computeFormState, requiresLogin, validateAnswers } from '@split/core';
import type { RedisKeyCommands } from '@split/core';
import { formSubmitBodySchema, parseFormConfig, publicFormSchema, zodIssuesToDetails } from '@split/contracts';
import type { FormSubmitError, FormType } from '@split/contracts';
import { AuthService } from '../auth/auth.service.js';
import { COOKIE_NAME } from '../auth/session-cookie.js';
import type { SessionData } from '../auth/session.types.js';
import { ApiException, ValidationException } from '../common/http/api-exceptions.js';
import { REDIS } from '../redis/redis.module.js';
import { FORM_STORE } from './forms-admin.controller.js';
import { FORMS_DISCORD } from './discord-forms-gateway.js';
import type { FormsDiscordGateway } from './discord-forms-gateway.js';

const SUBMIT_WINDOW_MS = 10 * 60 * 1000;
const SUBMIT_MAX_PER_WINDOW = 5;
let memberSeq = 0;

const ERROR_MESSAGES: Record<FormSubmitError, string> = {
    CLOSED: 'Este formulario no está aceptando respuestas.',
    LOGIN_REQUIRED: 'Inicia sesión con Discord para enviar este formulario.',
    NOT_MEMBER: 'Solo los miembros del servidor pueden enviar este formulario.',
    ROLE_NOT_ALLOWED: 'Tu rol no te permite enviar este formulario.',
    ALREADY_SUBMITTED: 'Ya enviaste este formulario.',
    COOLDOWN: 'Debes esperar antes de volver a enviarlo.',
    NOT_BANNED: 'Esta cuenta no está baneada en el servidor.',
    INVALID_ANSWERS: 'Revisa las respuestas del formulario.',
    RATE_LIMITED: 'Demasiados envíos, inténtalo más tarde.',
};

function reject(code: FormSubmitError, status: 'FORBIDDEN' | 'VALIDATION_ERROR' | 'RATE_LIMITED' = 'FORBIDDEN'): never {
    throw new ApiException(status, ERROR_MESSAGES[code], { details: { code } });
}

@Controller('api/public/forms')
export class FormsPublicController {
    private readonly store: PrismaFormStore;
    private readonly discord: FormsDiscordGateway;
    private readonly redis: RedisKeyCommands;
    private readonly auth: AuthService;

    public constructor(
        @Inject(FORM_STORE) store: PrismaFormStore,
        @Inject(FORMS_DISCORD) discord: FormsDiscordGateway,
        @Inject(REDIS) redis: RedisKeyCommands,
        @Inject(AuthService) auth: AuthService,
    ) {
        this.store = store;
        this.discord = discord;
        this.redis = redis;
        this.auth = auth;
    }

    private async session(req: Request): Promise<SessionData | null> {
        const found = await this.auth.sessionFromCookie(req.cookies?.[COOKIE_NAME] as string | undefined);
        return found?.session ?? null;
    }

    private async allowSubmit(ip: string, formId: string): Promise<boolean> {
        const key = `form-submit:${formId}:${ip}`;
        const now = Date.now();
        memberSeq += 1;
        try {
            await this.redis.zadd(key, now, `${now}:${memberSeq}`);
            await this.redis.zremrangebyscore(key, 0, now - SUBMIT_WINDOW_MS);
            const count = await this.redis.zcard(key);
            await this.redis.expire(key, Math.ceil(SUBMIT_WINDOW_MS / 1000));
            return count <= SUBMIT_MAX_PER_WINDOW;
        } catch {
            return true; // sin Redis no se bloquea el formulario
        }
    }

    @Get(':id')
    public async get(@Param('id') id: string, @Req() req: Request): Promise<unknown> {
        const form = await this.store.getPublic(id);
        if (!form) throw new ApiException('NOT_FOUND', 'El formulario no existe');
        const type = form.type as FormType;
        const config = parseFormConfig(form.config, type);
        const guild = (await this.discord.getGuild(form.guildId)) ?? { name: 'Servidor', icon: null };
        const session = await this.session(req);

        return publicFormSchema.parse({
            id: form.id,
            type,
            name: form.name,
            description: config.description,
            guild: { id: form.guildId, ...guild },
            questions: config.questions.map((question) => ({
                id: question.id,
                type: question.type,
                label: question.label,
                description: question.description ?? null,
                required: question.required,
                options: question.options,
            })),
            state: computeFormState(config.availability, form.submissions, new Date()),
            closedMessage: config.availability.closedMessage || ERROR_MESSAGES.CLOSED,
            requiresLogin: requiresLogin(config.access, type === 'BAN_APPEAL'),
            anonymous: config.publication.anonymous,
            viewer: session
                ? {
                      id: session.user.id,
                      username: session.user.globalName ?? session.user.username,
                      avatar: session.user.avatar,
                  }
                : null,
        });
    }

    @Post(':id/submit')
    @HttpCode(201)
    public async submit(@Param('id') id: string, @Body() body: unknown, @Req() req: Request): Promise<unknown> {
        const parsed = formSubmitBodySchema.safeParse(body);
        if (!parsed.success) throw new ValidationException(zodIssuesToDetails(parsed.error));
        if (parsed.data.website) return { ok: true }; // señuelo: los bots lo rellenan; se descarta sin avisar

        const form = await this.store.getPublic(id);
        if (!form) throw new ApiException('NOT_FOUND', 'El formulario no existe');
        if (!(await this.allowSubmit(req.ip ?? 'unknown', id))) reject('RATE_LIMITED', 'RATE_LIMITED');

        const type = form.type as FormType;
        const isAppeal = type === 'BAN_APPEAL';
        const config = parseFormConfig(form.config, type);
        const now = new Date();
        if (computeFormState(config.availability, form.submissions, now) !== 'open') reject('CLOSED');
        if (!config.publication.channelId) reject('CLOSED');

        const session = await this.session(req);
        let viewer: Viewer | null = null;
        if (session) {
            const needsMember = config.access.mode === 'members' || config.access.roleIds.length > 0;
            const member =
                needsMember && !isAppeal ? await this.discord.getMember(form.guildId, session.user.id) : null;
            viewer = { id: session.user.id, isMember: member ? member.isMember : null, roleIds: member?.roleIds ?? [] };
            if (needsMember && !isAppeal && member === null) {
                throw new ApiException(
                    'INTERNAL',
                    'No se pudo comprobar tu pertenencia al servidor, inténtalo de nuevo.',
                );
            }
        }
        const last = viewer ? await this.store.lastByUser(form.id, viewer.id) : null;
        const denied = checkAccess(config.access, viewer, last, now, isAppeal);
        if (denied) reject(denied, denied === 'LOGIN_REQUIRED' ? 'FORBIDDEN' : 'FORBIDDEN');

        if (isAppeal && viewer) {
            const banned = await this.discord.isBanned(form.guildId, viewer.id);
            if (banned === null)
                throw new ApiException('INTERNAL', 'No se pudo comprobar el baneo, inténtalo de nuevo.');
            if (!banned) reject('NOT_BANNED');
        }

        const result = validateAnswers(config.questions as RuleQuestion[], parsed.data.answers);
        if (!result.ok) {
            throw new ApiException('VALIDATION_ERROR', ERROR_MESSAGES.INVALID_ANSWERS, {
                details: { code: 'INVALID_ANSWERS' satisfies FormSubmitError, errors: result.errors },
            });
        }

        await this.store.createSubmission({
            formId: form.id,
            guildId: form.guildId,
            userId: viewer?.id ?? null,
            username: session ? (session.user.globalName ?? session.user.username) : null,
            answers: result.answers.map(({ label, value }) => ({ label, value })),
            status: isAppeal ? 'PENDING' : null,
        });
        return { ok: true };
    }
}
