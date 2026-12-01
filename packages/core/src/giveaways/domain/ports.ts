/**
 * Puertos del contexto de giveaways.
 */

export interface GiveawaySummary {
    id: number;
    guildId: string;
    channelId: string;
    messageId: string;
    prize: string;
    winnerCount: number;
    hostId: string;
    requiredRoleId: string | null;
    endsAt: Date;
    ended: boolean;
    endedAt: Date | null;
    winners: string[];
}

export interface GiveawayData extends GiveawaySummary {
    entries: string[];
}

export interface NewGiveawayData {
    guildId: string;
    channelId: string;
    messageId: string;
    prize: string;
    winnerCount: number;
    hostId: string;
    requiredRoleId: string | null;
    endsAt: Date;
}

export interface GiveawayRepository {
    create(data: NewGiveawayData): Promise<GiveawayData>;
    getById(id: number, guildId?: string | null): Promise<GiveawayData | null>;
    getActive(guildId: string): Promise<GiveawaySummary[]>;
    getRecentEnded(guildId: string, limit: number): Promise<GiveawaySummary[]>;
    /** `guildIds`: restringe a los servidores que atiende este shard (undefined = todos). */
    getExpired(limit: number, guildIds?: string[]): Promise<GiveawaySummary[]>;
    /** true si se añadió; false si ya participaba. */
    addEntry(giveawayId: number, userId: string): Promise<boolean>;
    countEntries(giveawayId: number): Promise<number>;
    finish(id: number, winnerIds: string[]): Promise<void>;
    setWinners(id: number, winnerIds: string[]): Promise<void>;
    setMessageId(id: number, messageId: string): Promise<void>;
}
