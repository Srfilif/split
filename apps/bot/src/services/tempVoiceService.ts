/**
 * Fachada de voz temporal: decisiones en @split/core; creación/borrado de canales y movimiento en Discord aquí.
 */
import { ChannelType, PermissionFlagsBits, type VoiceBasedChannel, type VoiceState } from 'discord.js';
import { createTempVoiceModule } from '@split/core';
import db from '../database/index.js';
import Logger from '../utils/logger.js';

let mod: ReturnType<typeof createTempVoiceModule> | null = null;

function ctx() {
    if (!mod) mod = createTempVoiceModule({ prisma: db.getPrisma() });
    return mod;
}

class TempVoiceService {
    /** Inyecta un módulo alternativo (tests). */
    useModule(custom: ReturnType<typeof createTempVoiceModule> | null) {
        mod = custom;
    }

    get core() {
        return ctx();
    }

    /** Procesa un cambio de estado de voz. No lanza: los fallos de permisos solo se registran. */
    async handle(oldState: VoiceState, newState: VoiceState): Promise<void> {
        const member = newState.member ?? oldState.member;
        if (!member || member.user.bot) return;
        const guild = newState.guild;
        if (oldState.channelId === newState.channelId) return;

        const decisions = await ctx().handleChange.execute({
            guildId: guild.id,
            userId: member.id,
            username: member.displayName,
            beforeChannelId: oldState.channelId,
            afterChannelId: newState.channelId,
            beforeMemberCount: oldState.channel?.members.size ?? 0,
        });

        for (const decision of decisions) {
            try {
                if (decision.kind === 'create') {
                    const channel = await guild.channels.create({
                        name: decision.name,
                        type: ChannelType.GuildVoice,
                        parent: decision.categoryId ?? newState.channel?.parentId ?? null,
                        permissionOverwrites: [
                            {
                                id: member.id,
                                allow: [
                                    PermissionFlagsBits.ManageChannels,
                                    PermissionFlagsBits.MoveMembers,
                                    PermissionFlagsBits.Connect,
                                ],
                            },
                        ],
                        reason: 'Voz temporal',
                    });
                    await ctx().register.execute({ guildId: guild.id, channelId: channel.id, ownerId: member.id });
                    await member.voice.setChannel(channel).catch(async (err: Error) => {
                        // Si no se pudo mover al usuario (se fue), no dejamos la sala huérfana.
                        Logger.warn(`[TempVoice] No se pudo mover a ${member.id}: ${err.message}`);
                        await this.remove(channel);
                    });
                } else if (decision.kind === 'delete') {
                    const channel = guild.channels.cache.get(decision.channelId);
                    if (channel?.isVoiceBased()) await this.remove(channel);
                    else await ctx().forget.execute({ channelId: decision.channelId });
                }
            } catch (err) {
                Logger.warn(`[TempVoice] ${decision.kind} falló: ${(err as Error).message}`);
            }
        }
    }

    private async remove(channel: VoiceBasedChannel) {
        await channel
            .delete('Voz temporal vacía')
            .catch((err: Error) => Logger.warn(`[TempVoice] borrar: ${err.message}`));
        await ctx().forget.execute({ channelId: channel.id });
    }
}

export default new TempVoiceService();
