import type { Prisma, PrismaClient, RoleMenu as MenuRow, ScheduledRole as ScheduledRow } from '@prisma/client';
import type { ScheduleAction, ScheduledChange } from '../../domain/autoroles-rules.js';

/** Configuración como JSON opaco: la validan la API y el bot con @split/contracts. */
export type AutoRolesConfigData = Record<string, unknown>;

function toChange(row: ScheduledRow): ScheduledChange {
    return {
        id: row.id,
        guildId: row.guildId,
        userId: row.userId,
        roleId: row.roleId,
        action: row.action === 'REMOVE' ? 'REMOVE' : 'ADD',
        runAt: row.runAt,
    };
}

/** Reglas de autoroles por servidor + cambios de rol programados (retrasos y roles temporales). */
export class PrismaAutoRolesStore {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async getConfig(guildId: string): Promise<AutoRolesConfigData | null> {
        const row = await this.prisma.autoRoleSettings.findUnique({ where: { guildId } });
        return row ? ((row.config ?? {}) as AutoRolesConfigData) : null;
    }

    public async saveConfig(guildId: string, config: AutoRolesConfigData): Promise<void> {
        const json = config as Prisma.InputJsonValue;
        await this.prisma.autoRoleSettings.upsert({
            where: { guildId },
            update: { config: json },
            create: { guildId, config: json },
        });
    }

    // ── Programados ──────────────────────────────

    /** Programa un cambio. Un mismo (usuario, rol, acción) solo tiene uno pendiente: el nuevo sustituye al anterior. */
    public async schedule(input: {
        guildId: string;
        userId: string;
        roleId: string;
        action: ScheduleAction;
        runAt: Date;
        reason?: string;
    }): Promise<void> {
        await this.prisma.$transaction([
            this.prisma.scheduledRole.deleteMany({
                where: { guildId: input.guildId, userId: input.userId, roleId: input.roleId, action: input.action },
            }),
            this.prisma.scheduledRole.create({
                data: {
                    guildId: input.guildId,
                    userId: input.userId,
                    roleId: input.roleId,
                    action: input.action,
                    runAt: input.runAt,
                    reason: input.reason ?? null,
                },
            }),
        ]);
    }

    public async cancel(guildId: string, userId: string, roleId: string, action?: ScheduleAction): Promise<number> {
        const result = await this.prisma.scheduledRole.deleteMany({
            where: { guildId, userId, roleId, ...(action ? { action } : {}) },
        });
        return result.count;
    }

    /** Cambios cuya hora ya pasó. */
    public async due(now: Date, limit = 50): Promise<ScheduledChange[]> {
        const rows = await this.prisma.scheduledRole.findMany({
            where: { runAt: { lte: now } },
            orderBy: { runAt: 'asc' },
            take: limit,
        });
        return rows.map(toChange);
    }

    public async done(id: number): Promise<void> {
        await this.prisma.scheduledRole.deleteMany({ where: { id } });
    }

    public async listForUser(guildId: string, userId: string): Promise<ScheduledChange[]> {
        const rows = await this.prisma.scheduledRole.findMany({
            where: { guildId, userId },
            orderBy: { runAt: 'asc' },
        });
        return rows.map(toChange);
    }

    public countPending(guildId: string): Promise<number> {
        return this.prisma.scheduledRole.count({ where: { guildId } });
    }
}

// ── Menús de roles ──────────────────────────────

export interface RoleMenuData {
    id: number;
    guildId: string;
    name: string;
    channelId: string;
    messageId: string | null;
    publishedAt: Date | null;
    publishRequestedAt: Date | null;
    publishError: string | null;
    config: AutoRolesConfigData;
}

function toMenu(row: MenuRow): RoleMenuData {
    return {
        id: row.id,
        guildId: row.guildId,
        name: row.name,
        channelId: row.channelId,
        messageId: row.messageId,
        publishedAt: row.publishedAt,
        publishRequestedAt: row.publishRequestedAt,
        publishError: row.publishError,
        config: (row.config ?? {}) as AutoRolesConfigData,
    };
}

export class PrismaRoleMenuStore {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async list(guildId: string): Promise<RoleMenuData[]> {
        const rows = await this.prisma.roleMenu.findMany({ where: { guildId }, orderBy: { id: 'asc' } });
        return rows.map(toMenu);
    }

    public count(guildId: string): Promise<number> {
        return this.prisma.roleMenu.count({ where: { guildId } });
    }

    public async get(guildId: string, id: number): Promise<RoleMenuData | null> {
        const row = await this.prisma.roleMenu.findFirst({ where: { id, guildId } });
        return row ? toMenu(row) : null;
    }

    /** Los botones y desplegables llevan solo el id del menú. */
    public async getById(id: number): Promise<RoleMenuData | null> {
        const row = await this.prisma.roleMenu.findUnique({ where: { id } });
        return row ? toMenu(row) : null;
    }

    public async create(
        guildId: string,
        name: string,
        channelId: string,
        config: AutoRolesConfigData,
    ): Promise<RoleMenuData> {
        return toMenu(
            await this.prisma.roleMenu.create({
                data: { guildId, name, channelId, config: config as Prisma.InputJsonValue },
            }),
        );
    }

    public async update(
        guildId: string,
        id: number,
        data: { name: string; channelId: string; config: AutoRolesConfigData },
    ): Promise<RoleMenuData | null> {
        const result = await this.prisma.roleMenu.updateMany({
            where: { id, guildId },
            data: { name: data.name, channelId: data.channelId, config: data.config as Prisma.InputJsonValue },
        });
        return result.count === 0 ? null : this.get(guildId, id);
    }

    public async remove(guildId: string, id: number): Promise<boolean> {
        return (await this.prisma.roleMenu.deleteMany({ where: { id, guildId } })).count > 0;
    }

    public async requestPublish(guildId: string, id: number): Promise<boolean> {
        const result = await this.prisma.roleMenu.updateMany({
            where: { id, guildId },
            data: { publishRequestedAt: new Date(), publishError: null },
        });
        return result.count > 0;
    }

    public async listPendingPublish(): Promise<RoleMenuData[]> {
        const rows = await this.prisma.roleMenu.findMany({
            where: { publishRequestedAt: { not: null } },
            orderBy: { publishRequestedAt: 'asc' },
            take: 20,
        });
        return rows.map(toMenu);
    }

    public async markPublished(id: number, messageId: string): Promise<void> {
        await this.prisma.roleMenu.update({
            where: { id },
            data: { messageId, publishedAt: new Date(), publishRequestedAt: null, publishError: null },
        });
    }

    public async markPublishError(id: number, error: string): Promise<void> {
        await this.prisma.roleMenu.update({
            where: { id },
            data: { publishRequestedAt: null, publishError: error.slice(0, 300) },
        });
    }
}
