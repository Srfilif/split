/**
 * events/autoModerationActionExecution.js
 */
'use strict';

import { AutoModerationActionType } from 'discord.js';
import loggerService from '../services/loggerService.js';
import Logger from '../utils/logger.js';

const ACTION_NAMES = {
    [AutoModerationActionType.BlockMessage]: '🚫 Mensaje bloqueado',
    [AutoModerationActionType.SendAlertMessage]: '📣 Alerta enviada',
    [AutoModerationActionType.Timeout]: '⏱️ Timeout aplicado',
};

export default {
    name: 'autoModerationActionExecution',

    async execute(execution) {
        try {
            const guild = execution.guild;
            if (!guild) return;

            const user = await guild.client.users.fetch(execution.userId).catch(() => null);
            const channel = execution.channelId
                ? (guild.channels.cache.get(execution.channelId)?.toString() ?? `<#${execution.channelId}>`)
                : '`[desconocido]`';

            const payload = loggerService._buildEventPayload('AUTOMOD_ACTION', {
                user: user?.tag ?? `ID: ${execution.userId}`,
                userId: execution.userId,
                channel,
                ruleName: execution.ruleName ?? 'Desconocida',
                action: ACTION_NAMES[execution.action?.type] ?? `Tipo ${execution.action?.type}`,
                content: execution.content ?? null,
            });

            await loggerService.dispatchLog(guild, 'AUTOMOD_ACTION', payload);
        } catch (err) {
            Logger.error(`[autoModerationActionExecution] ${err.message}`);
        }
    },
};
