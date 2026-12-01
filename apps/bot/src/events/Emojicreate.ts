/**
 * events/emojiCreate.js
 */
'use strict';

import loggerService from '../services/loggerService.js';
import Logger from '../utils/logger.js';

export default {
    name: 'emojiCreate',

    async execute(emoji) {
        try {
            // 🔍 Audit Logs
            let executor = 'Desconocido';

            try {
                const audit = await emoji.guild.fetchAuditLogs({
                    limit: 1,
                    type: 60, // EMOJI_CREATE
                });

                const entry = audit.entries.first();

                if (entry?.executor) {
                    executor = `<@${entry.executor.id}>`;
                }
            } catch {}

            const payload = loggerService._buildEventPayload('EMOJI_CREATE', {
                emojiName: emoji.name,
                emojiId: emoji.id,
                emojiUrl: emoji.imageURL({ dynamic: true, size: 256 }),
                animated: emoji.animated,
                executor,
                createdAt: Math.floor(Date.now() / 1000),
            });

            await loggerService.dispatchLog(emoji.guild, 'EMOJI_CREATE', payload);
        } catch (err) {
            Logger.error(`[emojiCreate] ${err.message ?? err}`);
        }
    },
};
