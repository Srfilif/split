import { Inject, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { UnauthorizedApiException } from '../common/http/api-exceptions.js';
import { COOKIE_NAME } from './session-cookie.js';
import type { DiscordGuildRef, SessionData } from './session.types.js';
import { AuthService } from './auth.service.js';

export interface AuthedRequest extends Request {
    authSid?: string;
    authSession?: SessionData;
    authGuild?: DiscordGuildRef;
}

@Injectable()
export class SessionGuard implements CanActivate {
    private readonly auth: AuthService;

    public constructor(@Inject(AuthService) auth: AuthService) {
        this.auth = auth;
    }

    public async canActivate(context: ExecutionContext): Promise<boolean> {
        const req = context.switchToHttp().getRequest<AuthedRequest>();
        const found = await this.auth.sessionFromCookie(req.cookies?.[COOKIE_NAME] as string | undefined);
        if (!found) throw new UnauthorizedApiException();
        req.authSid = found.sid;
        req.authSession = found.session;
        return true;
    }
}
