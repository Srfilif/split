import { Inject, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { GuildNotFoundException, UnauthorizedApiException } from '../common/http/api-exceptions.js';
import { COOKIE_NAME } from './session-cookie.js';
import { AuthService } from './auth.service.js';
import type { AuthedRequest } from './session.guard.js';

/** Sesión + guild gestionable + bot dentro. Deja session y guild en la request. */
@Injectable()
export class GuildAccessGuard implements CanActivate {
    private readonly auth: AuthService;

    public constructor(@Inject(AuthService) auth: AuthService) {
        this.auth = auth;
    }

    public async canActivate(context: ExecutionContext): Promise<boolean> {
        const req = context.switchToHttp().getRequest<AuthedRequest>();
        const found = await this.auth.sessionFromCookie(req.cookies?.[COOKIE_NAME] as string | undefined);
        if (!found) throw new UnauthorizedApiException();
        const guildId = req.params.guildId as string | undefined;
        if (typeof guildId !== 'string' || guildId.length === 0) throw new GuildNotFoundException();
        const { guild } = await this.auth.resolveGuildAccess(found.sid, found.session, guildId);
        req.authSid = found.sid;
        req.authSession = found.session;
        req.authGuild = guild;
        return true;
    }
}
