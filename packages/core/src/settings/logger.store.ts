/**
 * Acceso a datos del logger (réplica tipada de loggerRepository).
 */
import type { LogEvent, PrismaClient } from '@prisma/client';
import { VALID_EVENTS } from '../logger/domain/log-events.js';

function assertEvent(event: string): void {
    if (!VALID_EVENTS.includes(event)) throw new Error(`Evento inválido: "${event}"`);
}

interface LoggerConfigRow {
    event: string;
    channelId: string;
    enabled: boolean;
    useEmbed: boolean;
    color: string;
}

function toEventConfig(row: LoggerConfigRow): LoggerEventConfig {
    return {
        event: row.event,
        channelId: row.channelId,
        enabled: row.enabled,
        useEmbed: row.useEmbed,
        color: row.color,
    };
}

export interface LoggerEventConfig {
    event: string;
    channelId: string;
    enabled: boolean;
    useEmbed: boolean;
    color: string;
}

export interface LoggerSettingsData {
    enabled: boolean;
    ignoreBots: boolean;
    ignoredChannels: string[];
    ignoredRoles: string[];
    configs: LoggerEventConfig[];
}

export interface LoggerOptionsPatch {
    ignoreBots?: boolean;
    ignoredChannels?: string[];
    ignoredRoles?: string[];
}

export interface LoggerConfigPatch {
    channelId: string;
    enabled: boolean;
    useEmbed?: boolean;
    color?: string;
}

export interface LoggerSettingsStore {
    getSettings(guildId: string): Promise<LoggerSettingsData>;
    findSettings(guildId: string): Promise<LoggerSettingsData | null>;
    getConfig(guildId: string, event: string): Promise<LoggerEventConfig | null>;
    setEnabled(guildId: string, enabled: boolean): Promise<void>;
    updateOptions(guildId: string, patch: LoggerOptionsPatch): Promise<void>;
    listConfigs(guildId: string): Promise<LoggerEventConfig[]>;
    upsertConfig(guildId: string, event: string, data: LoggerConfigPatch): Promise<void>;
    toggleEvent(guildId: string, event: string, enabled: boolean): Promise<void>;
    deleteConfig(guildId: string, event: string): Promise<void>;
    resetAll(guildId: string): Promise<void>;
}

function stringList(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is string => typeof item === 'string');
}

export class PrismaLoggerSettingsStore implements LoggerSettingsStore {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async getSettings(guildId: string): Promise<LoggerSettingsData> {
        const found = await this.findSettings(guildId);
        return (
            found ?? { enabled: false, ignoreBots: true, ignoredChannels: [], ignoredRoles: [], configs: [] }
        );
    }

    public async findSettings(guildId: string): Promise<LoggerSettingsData | null> {
        const s = await this.prisma.guildLoggerSettings.findUnique({
            where: { guildId },
            include: { configs: true },
        });
        if (!s) return null;
        return {
            enabled: s.enabled,
            ignoreBots: s.ignoreBots,
            ignoredChannels: stringList(s.ignoredChannels),
            ignoredRoles: stringList(s.ignoredRoles),
            configs: s.configs.map(toEventConfig),
        };
    }

    public async getConfig(guildId: string, event: string): Promise<LoggerEventConfig | null> {
        const row = await this.prisma.loggerConfig.findUnique({
            where: { guildId_event: { guildId, event: event as LogEvent } },
        });
        return row ? toEventConfig(row) : null;
    }

    public async setEnabled(guildId: string, enabled: boolean): Promise<void> {
        await this.prisma.guildLoggerSettings.upsert({
            where: { guildId },
            update: { enabled },
            create: { guildId, enabled },
        });
    }

    public async updateOptions(guildId: string, patch: LoggerOptionsPatch): Promise<void> {
        const data: { ignoreBots?: boolean; ignoredChannels?: string[]; ignoredRoles?: string[] } = {};
        if (typeof patch.ignoreBots === 'boolean') data.ignoreBots = patch.ignoreBots;
        if (Array.isArray(patch.ignoredChannels)) data.ignoredChannels = patch.ignoredChannels;
        if (Array.isArray(patch.ignoredRoles)) data.ignoredRoles = patch.ignoredRoles;
        await this.prisma.guildLoggerSettings.upsert({
            where: { guildId },
            update: data,
            create: { guildId, ...data },
        });
    }

    public async listConfigs(guildId: string): Promise<LoggerEventConfig[]> {
        const rows = await this.prisma.loggerConfig.findMany({
            where: { guildId },
            orderBy: { event: 'asc' },
        });
        return rows.map(toEventConfig);
    }

    public async upsertConfig(guildId: string, event: string, data: LoggerConfigPatch): Promise<void> {
        assertEvent(event);
        const settings = await this.prisma.guildLoggerSettings.upsert({
            where: { guildId },
            update: {},
            create: { guildId },
        });
        await this.prisma.loggerConfig.upsert({
            where: { guildId_event: { guildId, event: event as LogEvent } },
            update: { ...data, updatedAt: new Date() },
            create: { guildId, event: event as LogEvent, settingsId: settings.id, ...data },
        });
    }

    public async toggleEvent(guildId: string, event: string, enabled: boolean): Promise<void> {
        assertEvent(event);
        if (typeof enabled !== 'boolean') throw new Error('enabled debe ser booleano');
        const existing = await this.prisma.loggerConfig.findUnique({
            where: { guildId_event: { guildId, event: event as LogEvent } },
        });
        if (!existing) throw new Error(`El evento ${event} no está configurado`);
        await this.prisma.loggerConfig.update({
            where: { guildId_event: { guildId, event: event as LogEvent } },
            data: { enabled, updatedAt: new Date() },
        });
    }

    public async deleteConfig(guildId: string, event: string): Promise<void> {
        await this.prisma.loggerConfig.deleteMany({ where: { guildId, event: event as LogEvent } });
    }

    public async resetAll(guildId: string): Promise<void> {
        await this.prisma.$transaction([
            this.prisma.loggerConfig.deleteMany({ where: { guildId } }),
            this.prisma.guildLoggerSettings.deleteMany({ where: { guildId } }),
        ]);
    }
}
