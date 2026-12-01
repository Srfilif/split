export interface TempVoiceSettingsData {
    guildId: string;
    enabled: boolean;
    triggerChannelId: string | null;
    categoryId: string | null;
    nameTemplate: string;
}

export interface TempVoiceRepository {
    getSettings(guildId: string): Promise<TempVoiceSettingsData>;
    updateSettings(
        guildId: string,
        patch: Partial<Omit<TempVoiceSettingsData, 'guildId'>>,
    ): Promise<TempVoiceSettingsData>;
    registerChannel(guildId: string, channelId: string, ownerId: string): Promise<void>;
    isTemporary(channelId: string): Promise<boolean>;
    /** Devuelve true si existía y se borró. */
    unregisterChannel(channelId: string): Promise<boolean>;
    listChannels(guildId: string): Promise<string[]>;
}
