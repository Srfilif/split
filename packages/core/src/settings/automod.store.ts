/**
 * Acceso a datos de AutoMod (réplica tipada de automodService.get/updateSettings).
 * Las listas viajan como arrays; serializarlas a JSON es trabajo del store.
 */
import type { PrismaClient } from '@prisma/client';

export interface AutomodSettingsData {
    enabled: boolean;
    antiInvite: boolean;
    antiLinks: boolean;
    antiWords: boolean;
    antiSpam: boolean;
    antiMention: boolean;
    antiMassEmoji: boolean;
    bannedWords: string[];
    whitelistInvites: string[];
    whitelistLinks: string[];
    spamMessages: number;
    spamWindowSec: number;
    maxMentions: number;
    maxEmojis: number;
    action: string;
    timeoutSeconds: number;
    logChannelId: string | null;
    exemptRoles: string[];
    exemptChannels: string[];
}

export interface AutomodSettingsPatch {
    enabled?: boolean;
    antiInvite?: boolean;
    antiLinks?: boolean;
    antiWords?: boolean;
    antiSpam?: boolean;
    antiMention?: boolean;
    antiMassEmoji?: boolean;
    bannedWords?: string[];
    whitelistInvites?: string[];
    whitelistLinks?: string[];
    spamMessages?: number;
    spamWindowSec?: number;
    maxMentions?: number;
    maxEmojis?: number;
    action?: string;
    timeoutSeconds?: number;
    logChannelId?: string | null;
    exemptRoles?: string[];
    exemptChannels?: string[];
}

export interface AutomodSettingsStore {
    get(guildId: string): Promise<AutomodSettingsData>;
    update(guildId: string, patch: AutomodSettingsPatch): Promise<void>;
}

function parseList(json: string | null | undefined): string[] {
    try {
        const parsed: unknown = JSON.parse(json ?? '[]');
        if (!Array.isArray(parsed)) return [];
        return parsed.filter((item): item is string => typeof item === 'string');
    } catch {
        return [];
    }
}

export class PrismaAutomodSettingsStore implements AutomodSettingsStore {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async get(guildId: string): Promise<AutomodSettingsData> {
        const s = await this.prisma.autoModSettings.upsert({
            where: { guildId },
            update: {},
            create: {
                guildId,
                whitelistInvites: '[]',
                whitelistLinks: '[]',
                bannedWords: '[]',
                exemptRoles: '[]',
                exemptChannels: '[]',
            },
        });
        return {
            enabled: s.enabled,
            antiInvite: s.antiInvite,
            antiLinks: s.antiLinks,
            antiWords: s.antiWords,
            antiSpam: s.antiSpam,
            antiMention: s.antiMention,
            antiMassEmoji: s.antiMassEmoji,
            bannedWords: parseList(s.bannedWords),
            whitelistInvites: parseList(s.whitelistInvites),
            whitelistLinks: parseList(s.whitelistLinks),
            spamMessages: s.spamMessages,
            spamWindowSec: s.spamWindowSec,
            maxMentions: s.maxMentions,
            maxEmojis: s.maxEmojis,
            action: s.action,
            timeoutSeconds: s.timeoutSeconds,
            logChannelId: s.logChannelId ?? null,
            exemptRoles: parseList(s.exemptRoles),
            exemptChannels: parseList(s.exemptChannels),
        };
    }

    public async update(guildId: string, patch: AutomodSettingsPatch): Promise<void> {
        await this.get(guildId);
        await this.prisma.autoModSettings.update({
            where: { guildId },
            data: {
                ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
                ...(patch.antiInvite !== undefined ? { antiInvite: patch.antiInvite } : {}),
                ...(patch.antiLinks !== undefined ? { antiLinks: patch.antiLinks } : {}),
                ...(patch.antiWords !== undefined ? { antiWords: patch.antiWords } : {}),
                ...(patch.antiSpam !== undefined ? { antiSpam: patch.antiSpam } : {}),
                ...(patch.antiMention !== undefined ? { antiMention: patch.antiMention } : {}),
                ...(patch.antiMassEmoji !== undefined ? { antiMassEmoji: patch.antiMassEmoji } : {}),
                ...(patch.bannedWords !== undefined ? { bannedWords: JSON.stringify(patch.bannedWords) } : {}),
                ...(patch.whitelistInvites !== undefined
                    ? { whitelistInvites: JSON.stringify(patch.whitelistInvites) }
                    : {}),
                ...(patch.whitelistLinks !== undefined ? { whitelistLinks: JSON.stringify(patch.whitelistLinks) } : {}),
                ...(patch.spamMessages !== undefined ? { spamMessages: patch.spamMessages } : {}),
                ...(patch.spamWindowSec !== undefined ? { spamWindowSec: patch.spamWindowSec } : {}),
                ...(patch.maxMentions !== undefined ? { maxMentions: patch.maxMentions } : {}),
                ...(patch.maxEmojis !== undefined ? { maxEmojis: patch.maxEmojis } : {}),
                ...(patch.action !== undefined ? { action: patch.action } : {}),
                ...(patch.timeoutSeconds !== undefined ? { timeoutSeconds: patch.timeoutSeconds } : {}),
                ...(patch.logChannelId !== undefined ? { logChannelId: patch.logChannelId } : {}),
                ...(patch.exemptRoles !== undefined ? { exemptRoles: JSON.stringify(patch.exemptRoles) } : {}),
                ...(patch.exemptChannels !== undefined ? { exemptChannels: JSON.stringify(patch.exemptChannels) } : {}),
            },
        });
    }
}
