/**
 * Fachada de antiraid: la detección y la decisión viven en @split/core; sancionar y avisar, en Discord aquí.
 */
import { EmbedBuilder, type GuildMember } from 'discord.js';
import { createAntiRaidModule } from '@split/core';
import type { AntiRaidAction } from '@split/core';
import db from '../database/index.js';
import Logger from '../utils/logger.js';

let mod: ReturnType<typeof createAntiRaidModule> | null = null;

function ctx() {
    if (!mod) mod = createAntiRaidModule({ prisma: db.getPrisma() });
    return mod;
}

const TIMEOUT_MS = 60 * 60 * 1000;
const REASON = 'Antiraid: oleada de entradas';

class AntiRaidService {
    /** Inyecta un módulo alternativo (tests). */
    useModule(custom: ReturnType<typeof createAntiRaidModule> | null) {
        mod = custom;
    }

    get core() {
        return ctx();
    }

    /**
     * Procesa una entrada. Devuelve true si el miembro fue sancionado por el antiraid
     * (para no darle la bienvenida).
     */
    async handleJoin(member: GuildMember): Promise<boolean> {
        if (member.user.bot) return false;
        const decision = await ctx().handleJoin.execute({ guildId: member.guild.id, userId: member.id });
        if (decision.kind === 'none') return false;

        let sanctionedSelf = false;
        for (const userId of decision.userIds) {
            const target = userId === member.id ? member : await member.guild.members.fetch(userId).catch(() => null);
            if (!target) continue;
            const ok = await this.apply(decision.action, target);
            if (ok && userId === member.id && decision.action !== 'ALERT') sanctionedSelf = true;
        }

        if (decision.triggered) {
            await this.alert(member, decision.action, decision.userIds.length, decision.alertChannelId);
        }
        return sanctionedSelf;
    }

    private async apply(action: AntiRaidAction, target: GuildMember): Promise<boolean> {
        try {
            if (action === 'KICK') {
                if (!target.kickable) return false;
                await target.kick(REASON);
                return true;
            }
            if (action === 'TIMEOUT') {
                if (!target.moderatable) return false;
                await target.timeout(TIMEOUT_MS, REASON);
                return true;
            }
            return false;
        } catch (err) {
            Logger.warn(`[AntiRaid] ${action} a ${target.id} falló: ${(err as Error).message}`);
            return false;
        }
    }

    private async alert(member: GuildMember, action: AntiRaidAction, count: number, channelId: string | null) {
        Logger.warn(`[AntiRaid] Oleada detectada en ${member.guild.name} (${count} entradas, acción ${action})`);
        if (!channelId) return;
        const channel = member.guild.channels.cache.get(channelId);
        if (!channel?.isTextBased()) return;
        const embed = new EmbedBuilder()
            .setTitle('🚨 Antiraid')
            .setColor(0xed4245)
            .setDescription(`Oleada de **${count}** entradas detectada. Acción: **${action}**.`)
            .setTimestamp();
        await channel.send({ embeds: [embed] }).catch(() => {});
    }
}

export default new AntiRaidService();
