import type { Prisma, PrismaClient, VerificationSettings as Row } from '@prisma/client';

/** Configuración como JSON opaco: la validan la API y el bot con @split/contracts. */
export type VerificationConfigData = Record<string, unknown>;

export interface VerificationData {
    guildId: string;
    config: VerificationConfigData;
    messageId: string | null;
    publishedAt: Date | null;
    publishRequestedAt: Date | null;
    publishError: string | null;
}

function toData(row: Row): VerificationData {
    return {
        guildId: row.guildId,
        config: (row.config ?? {}) as VerificationConfigData,
        messageId: row.messageId,
        publishedAt: row.publishedAt,
        publishRequestedAt: row.publishRequestedAt,
        publishError: row.publishError,
    };
}

export class PrismaVerificationStore {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    /** null = el servidor nunca la configuró. */
    public async get(guildId: string): Promise<VerificationData | null> {
        const row = await this.prisma.verificationSettings.findUnique({ where: { guildId } });
        return row ? toData(row) : null;
    }

    public async save(guildId: string, config: VerificationConfigData): Promise<VerificationData> {
        const json = config as Prisma.InputJsonValue;
        const row = await this.prisma.verificationSettings.upsert({
            where: { guildId },
            update: { config: json },
            create: { guildId, config: json },
        });
        return toData(row);
    }

    /** Servidores con la verificación activa (para el barrido de expulsión). */
    public async listAll(): Promise<VerificationData[]> {
        const rows = await this.prisma.verificationSettings.findMany();
        return rows.map(toData);
    }

    public async requestPublish(guildId: string): Promise<boolean> {
        const result = await this.prisma.verificationSettings.updateMany({
            where: { guildId },
            data: { publishRequestedAt: new Date(), publishError: null },
        });
        return result.count > 0;
    }

    public async listPendingPublish(): Promise<VerificationData[]> {
        const rows = await this.prisma.verificationSettings.findMany({
            where: { publishRequestedAt: { not: null } },
            orderBy: { publishRequestedAt: 'asc' },
            take: 20,
        });
        return rows.map(toData);
    }

    public async markPublished(guildId: string, messageId: string): Promise<void> {
        await this.prisma.verificationSettings.update({
            where: { guildId },
            data: { messageId, publishedAt: new Date(), publishRequestedAt: null, publishError: null },
        });
    }

    public async markPublishError(guildId: string, error: string): Promise<void> {
        await this.prisma.verificationSettings.update({
            where: { guildId },
            data: { publishRequestedAt: null, publishError: error.slice(0, 300) },
        });
    }
}
