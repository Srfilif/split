/**
 * Seguimiento de invitaciones: caché de usos por servidor, detección al entrar un miembro y estadísticas.
 * Necesita el permiso "Gestionar servidor" para leer las invitaciones; sin él, el servidor se omite.
 */
import { PermissionFlagsBits } from 'discord.js';
import type { Guild, GuildMember, Invite } from 'discord.js';
import db from '../database/index.js';
import Logger from '../utils/logger.js';
import { detectUsedInvite } from './inviteTracking.js';
import type { InviteSnapshot } from './inviteTracking.js';

export interface InviterInfo {
    id: string | null;
    name: string;
    /** Miembros invitados por esta persona que siguen en el servidor. */
    count: number;
}

function snapshot(invite: Invite): InviteSnapshot {
    return { uses: invite.uses ?? 0, maxUses: invite.maxUses ?? 0, inviterId: invite.inviter?.id ?? null };
}

class InviteService {
    private readonly cache = new Map<string, Map<string, InviteSnapshot>>();

    private canRead(guild: Guild): boolean {
        return guild.members.me?.permissions.has(PermissionFlagsBits.ManageGuild) ?? false;
    }

    private async fetchSnapshots(guild: Guild): Promise<Map<string, InviteSnapshot> | null> {
        if (!this.canRead(guild)) return null;
        try {
            const invites = await guild.invites.fetch();
            return new Map(invites.map((invite) => [invite.code, snapshot(invite)]));
        } catch (error) {
            Logger.debug(`[Invites] No se pudieron leer las invitaciones de ${guild.id}: ${(error as Error).message}`);
            return null;
        }
    }

    /** Guarda el estado actual de las invitaciones (al arrancar y al entrar en un servidor). */
    async prime(guild: Guild): Promise<void> {
        const current = await this.fetchSnapshots(guild);
        if (current) this.cache.set(guild.id, current);
    }

    onInviteCreate(invite: Invite): void {
        if (!invite.guild) return;
        const known = this.cache.get(invite.guild.id) ?? new Map<string, InviteSnapshot>();
        known.set(invite.code, snapshot(invite));
        this.cache.set(invite.guild.id, known);
    }

    onInviteDelete(invite: Invite): void {
        // Se conserva en la caché: si se borró por agotar sus usos, resolveJoin la detecta como candidata.
        void invite;
    }

    /** Detecta quién invitó al miembro, lo registra y devuelve los datos para los placeholders. */
    async resolveJoin(member: GuildMember): Promise<InviterInfo | null> {
        const guild = member.guild;
        const before = this.cache.get(guild.id);
        const after = await this.fetchSnapshots(guild);
        if (!after) return null;
        this.cache.set(guild.id, after);
        if (!before) return null;

        const used = detectUsedInvite(before, after);
        try {
            const prisma = db.getPrisma();
            await prisma.inviteJoin.create({
                data: {
                    guildId: guild.id,
                    memberId: member.id,
                    inviterId: used?.inviterId ?? null,
                    code: used?.code ?? null,
                },
            });
            if (!used?.inviterId) return null;
            const count = await prisma.inviteJoin.count({
                where: { guildId: guild.id, inviterId: used.inviterId, leftAt: null },
            });
            const inviter =
                guild.members.cache.get(used.inviterId) ??
                (await guild.members.fetch(used.inviterId).catch(() => null));
            return { id: used.inviterId, name: inviter?.displayName ?? 'Desconocido', count };
        } catch (error) {
            Logger.warn(`[Invites] No se pudo registrar la entrada de ${member.id}: ${(error as Error).message}`);
            return null;
        }
    }

    async onLeave(member: GuildMember): Promise<void> {
        try {
            await db.getPrisma().inviteJoin.updateMany({
                where: { guildId: member.guild.id, memberId: member.id, leftAt: null },
                data: { leftAt: new Date() },
            });
        } catch (error) {
            Logger.warn(`[Invites] No se pudo marcar la salida de ${member.id}: ${(error as Error).message}`);
        }
    }

    async statsFor(guildId: string, userId: string): Promise<{ total: number; active: number; left: number }> {
        const prisma = db.getPrisma();
        const [total, left] = await Promise.all([
            prisma.inviteJoin.count({ where: { guildId, inviterId: userId } }),
            prisma.inviteJoin.count({ where: { guildId, inviterId: userId, leftAt: { not: null } } }),
        ]);
        return { total, left, active: total - left };
    }

    async top(guildId: string, limit = 10): Promise<Array<{ inviterId: string; active: number }>> {
        const rows = await db.getPrisma().inviteJoin.groupBy({
            by: ['inviterId'],
            where: { guildId, inviterId: { not: null }, leftAt: null },
            _count: { _all: true },
            orderBy: { _count: { inviterId: 'desc' } },
            take: limit,
        });
        return rows.flatMap((row) => (row.inviterId ? [{ inviterId: row.inviterId, active: row._count._all }] : []));
    }
}

export default new InviteService();
