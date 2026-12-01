/**
 * Borrado de los datos de un servidor y su programación (periodo de gracia).
 *
 * GUILD_SCOPED_MODELS enumera los modelos de Prisma con una columna `guildId`. Las tablas hijas sin `guildId`
 * (votos, entradas de sorteo, items de reaction roles...) caen por la cascada de la base de datos.
 * El test `purge-guild.test.ts` falla si se añade un modelo con `guildId` y se olvida aquí.
 */
import type { Prisma, PrismaClient } from '@prisma/client';

/** Delegados de Prisma (camelCase) que se vacían al borrar un servidor. */
export const GUILD_SCOPED_MODELS = [
    'commandLog',
    'guildSettings',
    'mute',
    'tempBan',
    'userLevel',
    'levelSettings',
    'levelReward',
    'ticketSettings',
    'ticket',
    'ticketPanel',
    'giveaway',
    'suggestionSettings',
    'suggestion',
    'purgeLog',
    'welcomeSettings',
    'leaveSettings',
    'guildLoggerSettings',
    'loggerConfig',
    'moderationCase',
    'warning',
    'moderationConfig',
    'economySettings',
    'economyUser',
    'economyShopItem',
    'economyTransaction',
    'autoModSettings',
    'autoModStrike',
    'autoModWhitelistWord',
    'reactionRolePanel',
    'customCommand',
    'poll',
    'reminder',
    'starboardSettings',
    'starboardEntry',
    'tempVoiceSettings',
    'tempVoiceChannel',
    'antiRaidSettings',
    'inviteJoin',
    'form',
    'formSubmission',
    'verificationSettings',
    'autoRoleSettings',
    'scheduledRole',
    'roleMenu',
] as const;

/** Modelos con `guildId` que NO se borran con esta lista (la propia tabla de purgas se limpia aparte). */
export const GUILD_PURGE_EXEMPT_MODELS = ['GuildPurge'] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Fecha en la que se borrarán los datos si el bot no vuelve. */
export function purgeDate(now: Date, graceDays: number): Date {
    return new Date(now.getTime() + Math.max(0, graceDays) * DAY_MS);
}

type DeleteDelegate = { deleteMany: (args: { where: { guildId: string } }) => Promise<{ count: number }> };

/** Borra todos los datos del servidor en una sola transacción. Devuelve las filas borradas por tabla. */
export async function purgeGuildData(prisma: PrismaClient, guildId: string): Promise<Record<string, number>> {
    const delegates = prisma as unknown as Record<string, DeleteDelegate>;
    const results = await prisma.$transaction(
        GUILD_SCOPED_MODELS.map(
            (model) =>
                delegates[model]!.deleteMany({ where: { guildId } }) as unknown as Prisma.PrismaPromise<{
                    count: number;
                }>,
        ),
    );
    const counts: Record<string, number> = {};
    GUILD_SCOPED_MODELS.forEach((model, index) => {
        const count = results[index]?.count ?? 0;
        if (count > 0) counts[model] = count;
    });
    return counts;
}

export interface GuildPurgeData {
    guildId: string;
    purgeAt: Date;
    reason: string | null;
}

/** Programación de borrados: se programa al quitar el bot y se cancela si vuelve. */
export class PrismaGuildPurgeStore {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    /** Programa (o reprograma) el borrado. */
    public async schedule(guildId: string, purgeAt: Date, reason?: string): Promise<void> {
        await this.prisma.guildPurge.upsert({
            where: { guildId },
            update: { purgeAt, reason: reason ?? null },
            create: { guildId, purgeAt, reason: reason ?? null },
        });
    }

    /** true si había un borrado pendiente que se canceló. */
    public async cancel(guildId: string): Promise<boolean> {
        return (await this.prisma.guildPurge.deleteMany({ where: { guildId } })).count > 0;
    }

    public async get(guildId: string): Promise<GuildPurgeData | null> {
        const row = await this.prisma.guildPurge.findUnique({ where: { guildId } });
        return row ? { guildId: row.guildId, purgeAt: row.purgeAt, reason: row.reason } : null;
    }

    public async due(now: Date, limit = 20): Promise<GuildPurgeData[]> {
        const rows = await this.prisma.guildPurge.findMany({
            where: { purgeAt: { lte: now } },
            orderBy: { purgeAt: 'asc' },
            take: limit,
        });
        return rows.map((row) => ({ guildId: row.guildId, purgeAt: row.purgeAt, reason: row.reason }));
    }

    /** Borra los datos y la propia programación, en el mismo paso. */
    public async purgeNow(guildId: string): Promise<Record<string, number>> {
        const counts = await purgeGuildData(this.prisma, guildId);
        await this.prisma.guildPurge.deleteMany({ where: { guildId } });
        return counts;
    }
}
