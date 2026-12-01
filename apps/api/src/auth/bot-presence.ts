import { Inject, Injectable } from '@nestjs/common';
import type { ApiConfig } from '@split/config';
import { API_CONFIG } from '../api-config.js';
import { DISCORD_API } from './discord-oauth.js';

export const BOT_PRESENCE = Symbol('BOT_PRESENCE');

/** ¿Está el bot en este guild? Solo vía REST (la API no tiene caché del bot). */
export interface BotPresence {
    isBotInGuild(guildId: string): Promise<boolean>;
}

@Injectable()
export class RestBotPresence implements BotPresence {
    private readonly botToken: string;

    public constructor(@Inject(API_CONFIG) config: ApiConfig) {
        this.botToken = config.BOT_TOKEN;
    }

    public async isBotInGuild(guildId: string): Promise<boolean> {
        if (!this.botToken) return false;
        try {
            const res = await fetch(`${DISCORD_API}/guilds/${guildId}`, {
                headers: { Authorization: `Bot ${this.botToken}` },
            });
            return res.ok;
        } catch {
            return false;
        }
    }
}
