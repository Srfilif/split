export interface StarboardSettingsData {
    guildId: string;
    enabled: boolean;
    channelId: string | null;
    threshold: number;
    allowSelfStar: boolean;
}

export interface StarboardEntryData {
    guildId: string;
    sourceChannelId: string;
    sourceMessageId: string;
    authorId: string;
    starboardMessageId: string | null;
    starCount: number;
}

export interface StarboardRepository {
    getSettings(guildId: string): Promise<StarboardSettingsData>;
    updateSettings(
        guildId: string,
        patch: Partial<Omit<StarboardSettingsData, 'guildId'>>,
    ): Promise<StarboardSettingsData>;
    findEntry(guildId: string, sourceMessageId: string): Promise<StarboardEntryData | null>;
    saveEntry(entry: StarboardEntryData): Promise<void>;
}
