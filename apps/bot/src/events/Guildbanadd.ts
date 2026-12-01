'use strict';

import { AuditLogEvent } from 'discord.js';
import loggerService from '../services/loggerService.js';
import Logger from '../utils/logger.js';

export default {
    name: 'guildBanAdd',

    async execute(ban) {
        try {
            const guild = ban.guild;
            if (!guild) return;

            const user = ban.user;

            // Obtener logs
            const fetchedLogs = await guild.fetchAuditLogs({
                limit: 1,
                type: AuditLogEvent.MemberBanAdd,
            });

            const banLog = fetchedLogs.entries.first();

            const isBan = banLog && banLog.target.id === user.id && Date.now() - banLog.createdTimestamp < 5000;

            const executor = isBan ? banLog.executor : null;

            const payload = loggerService._buildEventPayload('MEMBER_BAN', {
                user: `${user.tag}`,
                userId: user.id,
                executor: executor ? `${executor.tag}` : 'Desconocido',
                executorId: executor?.id ?? null,
                reason: banLog?.reason ?? 'Sin razón especificada',
            });

            await loggerService.dispatchLog(guild, 'MEMBER_BAN', payload);
        } catch (err) {
            Logger.error(`[guildBanAdd] ${err.message}`);
        }
    },
};
