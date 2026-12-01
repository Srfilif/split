/**
 * Puertos del contexto AutoMod: strikes y palabras permitidas.
 */
export interface StrikeData {
    id: number;
    guildId: string;
    userId: string;
    module: string;
    action: string;
    content: string | null;
    messageId: string | null;
    channelId: string | null;
    createdAt: Date;
}

export interface NewStrikeData {
    guildId: string;
    userId: string;
    module: string;
    action: string;
    content?: string | null;
    messageId?: string | null;
    channelId?: string | null;
}

export interface StrikeQuery {
    userId?: string | null;
    limit?: number;
    skip?: number;
}

export interface AutomodStrikeRepository {
    add(data: NewStrikeData): Promise<void>;
    list(guildId: string, query: StrikeQuery): Promise<{ strikes: StrikeData[]; total: number }>;
    clear(guildId: string, userId: string): Promise<number>;
}

export interface AutomodWhitelistWordRepository {
    list(guildId: string): Promise<string[]>;
}
