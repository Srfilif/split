/**
 * events/messageDelete.js
 */
'use strict';

import loggerService from '../services/loggerService.js';
import Logger from '../utils/logger.js';

export default {
    name: 'messageDelete',

    async execute(message) {
        try {
            if (message.partial) {
                try {
                    await message.fetch();
                } catch {
                    /* mensaje no en caché, continuar */
                }
            }

            if (message.author?.bot) return;
            if (!message.guild) return;

            const payload = loggerService._buildEventPayload('MESSAGE_DELETE', {
                user: message.author?.tag ?? 'Desconocido',
                userId: message.author?.id ?? '?',
                messageId: message.id,
                channel: message.channel.toString(),
                content: message.content?.slice(0, 1000) || '`[Sin contenido / Embed / Archivo]`',
                attachments: message.attachments?.size ? message.attachments.map((a) => a.url).join('\n') : null,
                avatar: message.author?.displayAvatarURL?.() ?? null,
            });

            await loggerService.dispatchLog(message.guild, 'MESSAGE_DELETE', payload);
        } catch (err) {
            Logger.error(`[messageDelete] ${err.message}`);
        }
    },
};
