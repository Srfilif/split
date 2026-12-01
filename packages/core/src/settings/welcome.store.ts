/**
 * Acceso a datos de bienvenidas/despedidas (réplica tipada del legacy
 * welcomeRepository más los defaults de lectura de modules.js).
 */
import { Prisma } from '@prisma/client';
import type { PrismaClient } from '@prisma/client';

/** Plantilla de mensaje como JSON opaco: la validan la API y el bot con @split/contracts. */
export type MessageTemplateData = Record<string, unknown>;

export interface WelcomeSettingsData {
    enabled: boolean;
    channelId: string | null;
    message: string | null;
    embedEnabled: boolean;
    embedColor: string;
    embedTitle: string | null;
    embedImageUrl: string | null;
    embedThumbnailUrl: string | null;
    embedFooter: string | null;
    template: MessageTemplateData | null;
    dmEnabled: boolean;
    dmMessage: string | null;
    autoRoleId: string | null;
}

export interface LeaveSettingsData {
    enabled: boolean;
    channelId: string | null;
    message: string | null;
    embedEnabled: boolean;
    embedColor: string;
    embedTitle: string | null;
    embedImageUrl: string | null;
    embedThumbnailUrl: string | null;
    embedFooter: string | null;
    template: MessageTemplateData | null;
}

export interface WelcomeSettingsPatch {
    enabled?: boolean;
    channelId?: string | null;
    message?: string | null;
    embedEnabled?: boolean;
    embedColor?: string;
    embedTitle?: string | null;
    embedImageUrl?: string | null;
    embedThumbnailUrl?: string | null;
    embedFooter?: string | null;
    template?: MessageTemplateData | null;
    dmEnabled?: boolean;
    dmMessage?: string | null;
    autoRoleId?: string | null;
}

export interface LeaveSettingsPatch {
    enabled?: boolean;
    channelId?: string | null;
    message?: string | null;
    embedEnabled?: boolean;
    embedColor?: string;
    embedTitle?: string | null;
    embedImageUrl?: string | null;
    embedThumbnailUrl?: string | null;
    embedFooter?: string | null;
    template?: MessageTemplateData | null;
}

export interface WelcomeSettingsStore {
    getWelcome(guildId: string): Promise<WelcomeSettingsData>;
    getLeave(guildId: string): Promise<LeaveSettingsData>;
    /** Lecturas anulables (distinguen "sin fila" para los comandos). */
    findWelcome(guildId: string): Promise<WelcomeSettingsData | null>;
    findLeave(guildId: string): Promise<LeaveSettingsData | null>;
    updateWelcome(guildId: string, patch: WelcomeSettingsPatch): Promise<void>;
    updateLeave(guildId: string, patch: LeaveSettingsPatch): Promise<void>;
}

/** Json nullable de Prisma: null explícito se guarda como DbNull. */
function toPrisma<T extends { template?: MessageTemplateData | null }>(patch: T) {
    const { template, ...rest } = patch;
    if (template === undefined) return rest;
    return { ...rest, template: template === null ? Prisma.DbNull : (template as Prisma.InputJsonValue) };
}

export class PrismaWelcomeSettingsStore implements WelcomeSettingsStore {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async getWelcome(guildId: string): Promise<WelcomeSettingsData> {
        const s = await this.prisma.welcomeSettings.findUnique({ where: { guildId } });
        return {
            enabled: s?.enabled ?? false,
            channelId: s?.channelId ?? null,
            message: s?.message ?? null,
            embedEnabled: s?.embedEnabled ?? false,
            embedColor: s?.embedColor ?? '#5865F2',
            embedTitle: s?.embedTitle ?? null,
            embedImageUrl: s?.embedImageUrl ?? null,
            embedThumbnailUrl: s?.embedThumbnailUrl ?? null,
            embedFooter: s?.embedFooter ?? null,
            template: (s?.template ?? null) as MessageTemplateData | null,
            dmEnabled: s?.dmEnabled ?? false,
            dmMessage: s?.dmMessage ?? null,
            autoRoleId: s?.autoRoleId ?? null,
        };
    }

    public async getLeave(guildId: string): Promise<LeaveSettingsData> {
        const s = await this.prisma.leaveSettings.findUnique({ where: { guildId } });
        return {
            enabled: s?.enabled ?? false,
            channelId: s?.channelId ?? null,
            message: s?.message ?? null,
            embedEnabled: s?.embedEnabled ?? false,
            embedColor: s?.embedColor ?? '#ED4245',
            embedTitle: s?.embedTitle ?? null,
            embedImageUrl: s?.embedImageUrl ?? null,
            embedThumbnailUrl: s?.embedThumbnailUrl ?? null,
            embedFooter: s?.embedFooter ?? null,
            template: (s?.template ?? null) as MessageTemplateData | null,
        };
    }

    public async findWelcome(guildId: string): Promise<WelcomeSettingsData | null> {
        const s = await this.prisma.welcomeSettings.findUnique({ where: { guildId } });
        if (!s) return null;
        return this.getWelcome(guildId);
    }

    public async findLeave(guildId: string): Promise<LeaveSettingsData | null> {
        const s = await this.prisma.leaveSettings.findUnique({ where: { guildId } });
        if (!s) return null;
        return this.getLeave(guildId);
    }

    public async updateWelcome(guildId: string, patch: WelcomeSettingsPatch): Promise<void> {
        await this.prisma.welcomeSettings.upsert({
            where: { guildId },
            update: toPrisma(patch),
            create: { guildId, ...toPrisma(patch) },
        });
    }

    public async updateLeave(guildId: string, patch: LeaveSettingsPatch): Promise<void> {
        await this.prisma.leaveSettings.upsert({
            where: { guildId },
            update: toPrisma(patch),
            create: { guildId, ...toPrisma(patch) },
        });
    }
}
