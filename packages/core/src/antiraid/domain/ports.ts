import type { AntiRaidAction } from './antiraid.js';

export interface AntiRaidSettingsData {
    guildId: string;
    enabled: boolean;
    joinThreshold: number;
    windowSeconds: number;
    action: AntiRaidAction;
    alertChannelId: string | null;
}

export interface AntiRaidRepository {
    getSettings(guildId: string): Promise<AntiRaidSettingsData>;
    updateSettings(
        guildId: string,
        patch: Partial<Omit<AntiRaidSettingsData, 'guildId'>>,
    ): Promise<AntiRaidSettingsData>;
}
