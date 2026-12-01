import type { ExecutionContext } from '@nestjs/common';
import { createParamDecorator } from '@nestjs/common';
import type { DiscordGuildRef } from './session.types.js';
import type { AuthedRequest } from './session.guard.js';

/** Guild resuelto por GuildAccessGuard. */
export const Guild = createParamDecorator((_data: unknown, ctx: ExecutionContext): DiscordGuildRef => {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const guild = req.authGuild;
    if (!guild) throw new Error('GuildAccessGuard no se ejecutó en esta ruta');
    return guild;
});
