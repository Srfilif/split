/**
 * Autoroles al entrar, roles temporales y el programador de cambios de rol.
 * Los cambios programados viven en la base de datos: sobreviven reinicios y se aplican cada 30 s.
 */
import { PrismaAutoRolesStore, canManageRole, dueChanges, matchingRules } from '@split/core';
import type { ScheduleAction } from '@split/core';
import { parseAutoRolesConfig } from '@split/contracts';
import db from '../database/index.js';
import Logger from '../utils/logger.js';

let store: PrismaAutoRolesStore | null = null;
export const autoRolesStore = () => (store ??= new PrismaAutoRolesStore(db.getPrisma()));

const SWEEP_MS = 30_000;

class AutoRolesService {
    private timer: ReturnType<typeof setInterval> | null = null;

    start(client) {
        if (this.timer) return;
        this.timer = setInterval(() => {
            void this.runDue(client).catch((error) => Logger.warn(`[AutoRoles] programador: ${error.message}`));
        }, SWEEP_MS);
        this.timer.unref();
    }

    stop() {
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
    }

    /** ¿Puede el bot gestionar este rol? (existe, no es de integración ni @everyone y está por debajo de su rol más alto). */
    botCanManage(guild, role): boolean {
        const me = guild.members.me;
        if (!me || !role || role.managed || role.id === guild.id) return false;
        return canManageRole(role.position, me.roles.highest.position, false);
    }

    /** Aplica las reglas al entrar: al instante o programadas con retraso. Se llama también para bots. */
    async handleJoin(member) {
        const data = await autoRolesStore().getConfig(member.guild.id);
        const config = parseAutoRolesConfig(data);
        if (!config.enabled) return;

        for (const rule of matchingRules(config.rules, member.user.bot)) {
            if (rule.delayMinutes > 0) {
                await autoRolesStore().schedule({
                    guildId: member.guild.id,
                    userId: member.id,
                    roleId: rule.roleId,
                    action: 'ADD',
                    runAt: new Date(Date.now() + rule.delayMinutes * 60_000),
                    reason: 'Autorol con retraso',
                });
                continue;
            }
            await this.apply(member, rule.roleId, 'ADD', 'Autorol al entrar');
        }
    }

    /** Da un rol durante un tiempo y programa su retirada. */
    async giveTemporary(member, roleId: string, durationMs: number, reason: string) {
        await this.apply(member, roleId, 'ADD', reason, true);
        await autoRolesStore().schedule({
            guildId: member.guild.id,
            userId: member.id,
            roleId,
            action: 'REMOVE',
            runAt: new Date(Date.now() + durationMs),
            reason,
        });
    }

    /** Añade o quita un rol; con `throwOnError` propaga el fallo (comandos), si no solo lo registra. */
    async apply(
        member,
        roleId: string,
        action: ScheduleAction,
        reason: string,
        throwOnError = false,
    ): Promise<boolean> {
        const role = member.guild.roles.cache.get(roleId);
        if (!this.botCanManage(member.guild, role)) {
            const message = `No puedo gestionar el rol ${roleId} (no existe, es de integración o está por encima de mi rol).`;
            if (throwOnError) throw new Error(message);
            Logger.warn(`[AutoRoles] ${message}`);
            return false;
        }
        try {
            if (action === 'ADD' && !member.roles.cache.has(roleId)) await member.roles.add(role, reason);
            if (action === 'REMOVE' && member.roles.cache.has(roleId)) await member.roles.remove(role, reason);
            return true;
        } catch (error) {
            if (throwOnError) throw error;
            Logger.warn(
                `[AutoRoles] No se pudo ${action === 'ADD' ? 'dar' : 'quitar'} el rol ${roleId}: ${error.message}`,
            );
            return false;
        }
    }

    /** Aplica los cambios programados cuya hora ya llegó. Un fallo se descarta para no reintentar eternamente. */
    async runDue(client) {
        const due = dueChanges(await autoRolesStore().due(new Date()), new Date());
        for (const change of due) {
            try {
                const guild = client.guilds.cache.get(change.guildId);
                const member = guild ? await guild.members.fetch(change.userId).catch(() => null) : null;
                if (member)
                    await this.apply(
                        member,
                        change.roleId,
                        change.action,
                        change.action === 'REMOVE' ? 'Rol temporal vencido' : 'Autorol con retraso',
                    );
            } finally {
                await autoRolesStore().done(change.id);
            }
        }
    }
}

export default new AutoRolesService();
