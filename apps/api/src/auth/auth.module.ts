import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { GuildAccessGuard } from './guild-access.guard.js';
import { SessionGuard } from './session.guard.js';
import { BOT_PRESENCE, RestBotPresence } from './bot-presence.js';
import { DISCORD_OAUTH, FetchDiscordOAuth } from './discord-oauth.js';
import { RedisSessionStore, SESSION_STORE } from './session-store.js';
import { RedisStateStore, STATE_STORE } from './state-store.js';

@Module({
    controllers: [AuthController],
    providers: [
        AuthService,
        SessionGuard,
        GuildAccessGuard,
        { provide: SESSION_STORE, useClass: RedisSessionStore },
        { provide: STATE_STORE, useClass: RedisStateStore },
        { provide: DISCORD_OAUTH, useClass: FetchDiscordOAuth },
        { provide: BOT_PRESENCE, useClass: RestBotPresence },
    ],
    exports: [AuthService, SessionGuard, GuildAccessGuard, BOT_PRESENCE],
})
export class AuthModule {}
