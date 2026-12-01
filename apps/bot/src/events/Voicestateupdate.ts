/**
 * events/voiceStateUpdate.js
 */
'use strict';

import type { APIEmbedField } from 'discord.js';

import loggerService from '../services/loggerService.js';
import tempVoiceService from '../services/tempVoiceService.js';
import Logger from '../utils/logger.js';

export default {
    name: 'voiceStateUpdate',

    async execute(oldState, newState) {
        // Salas temporales: independiente del logger (un fallo en uno no afecta al otro).
        await tempVoiceService.handle(oldState, newState).catch((err) => Logger.warn(`[TempVoice] ${err.message}`));

        try {
            const member = newState.member || oldState.member;
            if (!member || member.user.bot) return;

            const user = `<@${member.id}>`;
            const avatar = member.user.displayAvatarURL?.() ?? null;

            const oldChannel = oldState.channel;
            const newChannel = newState.channel;

            // ─────────────────────────────────────────────
            // 🔊 JOIN
            // ─────────────────────────────────────────────
            if (!oldChannel && newChannel) {
                const payload = loggerService._buildEventPayload('VOICE_JOIN', {
                    user,
                    avatar,
                    channel: `<#${newChannel.id}>`,
                    channelName: newChannel.name,
                    userCount: newChannel.members?.size ?? 0,
                    createdAt: Math.floor(Date.now() / 1000),
                });

                return await loggerService.dispatchLog(newState.guild, 'VOICE_JOIN', payload);
            }

            // ─────────────────────────────────────────────
            // 🔇 LEAVE
            // ─────────────────────────────────────────────
            // 🔇 LEAVE
            if (oldChannel && !newChannel) {
                const payload = loggerService._buildEventPayload('VOICE_LEAVE', {
                    user,
                    avatar,
                    channel: `<#${oldChannel.id}>`,
                    channelName: oldChannel.name,
                    userCount: oldChannel.members?.size ?? 0, // ✅ FIX
                    createdAt: Math.floor(Date.now() / 1000),
                });

                return await loggerService.dispatchLog(oldState.guild, 'VOICE_LEAVE', payload);
            }

            // ─────────────────────────────────────────────
            // 🔀 MOVE
            // ─────────────────────────────────────────────
            if (oldChannel && newChannel && oldChannel.id !== newChannel.id) {
                const payload = loggerService._buildEventPayload('VOICE_MOVE', {
                    user,
                    avatar,
                    oldChannel: `<#${oldChannel.id}>`,
                    newChannel: `<#${newChannel.id}>`,
                    oldCount: Number(oldChannel.members?.size ?? 0),
                    newCount: Number(newChannel.members?.size ?? 0),
                    createdAt: Math.floor(Date.now() / 1000),
                });

                return await loggerService.dispatchLog(newState.guild, 'VOICE_MOVE', payload);
            }

            // ─────────────────────────────────────────────
            // 🎙️ OPCIONAL: cambios dentro del canal
            // (mute / deaf / streaming)
            // ─────────────────────────────────────────────

            const changes: APIEmbedField[] = [];

            if (oldState.selfMute !== newState.selfMute) {
                changes.push({
                    name: '🎤 Micrófono',
                    value: `${oldState.selfMute ? '🔇 Silenciado' : '🔊 Activo'} → ${newState.selfMute ? '🔇 Silenciado' : '🔊 Activo'}`,
                    inline: true,
                });
            }

            if (oldState.selfDeaf !== newState.selfDeaf) {
                changes.push({
                    name: '🎧 Audición',
                    value: `${oldState.selfDeaf ? '🔇 Sordo' : '🔊 Escuchando'} → ${newState.selfDeaf ? '🔇 Sordo' : '🔊 Escuchando'}`,
                    inline: true,
                });
            }

            if (oldState.streaming !== newState.streaming) {
                changes.push({
                    name: '📺 Streaming',
                    value: `${oldState.streaming ? '📡 Sí' : '❌ No'} → ${newState.streaming ? '📡 Sí' : '❌ No'}`,
                    inline: true,
                });
            }

            if (changes.length) {
                const payload = loggerService._buildEventPayload('VOICE_UPDATE', {
                    user,
                    avatar,
                    channel: newChannel ? `<#${newChannel.id}>` : 'Desconectado',
                    changes,
                    createdAt: Math.floor(Date.now() / 1000),
                });

                return await loggerService.dispatchLog(newState.guild, 'VOICE_UPDATE', payload);
            }
        } catch (err) {
            Logger.error(`[voiceStateUpdate] ${err.message}`);
        }
    },
};
