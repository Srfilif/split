/**
 * events/emojiDelete.js
 */
'use strict';

import loggerService from '../services/loggerService.js';
import Logger from '../utils/logger.js';

export default {
    name: 'emojiDelete',

    async execute(emoji) {
        try {
            // 🔍 Audit Logs
            let executor = 'Desconocido';

            try {
                const audit = await emoji.guild.fetchAuditLogs({
                    limit: 1,
                    type: 62, // EMOJI_DELETE
                });

                const entry = audit.entries.first();

                if (entry?.executor) {
                    executor = `<@${entry.executor.id}>`;
                }
            } catch {}

            const payload = loggerService._buildEventPayload('EMOJI_DELETE', {
                emojiName: emoji.name,
                emojiId: emoji.id,
                emojiUrl: emoji.imageURL({ dynamic: true, size: 256 }),
                animated: emoji.animated,
                executor,
                createdAt: Math.floor(Date.now() / 1000),
            });

            await loggerService.dispatchLog(emoji.guild, 'EMOJI_DELETE', payload);
        } catch (err) {
            Logger.error(`[emojiDelete] ${err.message ?? err}`);
        }
    },
};
