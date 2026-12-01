'use strict';

import { AuditLogEvent } from 'discord.js';
import loggerService from '../services/loggerService.js';
import Logger from '../utils/logger.js';

export default {
    name: 'guildBanRemove',

    async execute(ban) {
        try {
            const guild = ban.guild;
            if (!guild) return;

            const user = ban.user;

            let executor: string | null = null;
            let executorId: string | null = null;
            let reason = 'Sin razón especificada';

            try {
                const fetchedLogs = await guild.fetchAuditLogs({
                    limit: 1,
                    type: AuditLogEvent.MemberBanRemove,
                });

                const entry = fetchedLogs.entries.first();

                const isValid = entry && entry.target?.id === user.id && Date.now() - entry.createdTimestamp < 5000;

                if (isValid) {
                    executor = entry.executor?.tag ?? 'Desconocido';
                    executorId = entry.executor?.id ?? null;
                    reason = entry.reason ?? reason;
                }
            } catch {
                // Sin permisos de audit log
            }

            const payload = loggerService._buildEventPayload('MEMBER_UNBAN', {
                user: user.tag,
                userId: user.id,
                avatar: user.displayAvatarURL({ dynamic: true }),
                executor,
                executorId,
                reason,
            });

            await loggerService.dispatchLog(guild, 'MEMBER_UNBAN', payload);
        } catch (err) {
            Logger.error(`[guildBanRemove] ${err.message}`);
        }
    },
};
