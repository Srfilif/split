/**
 * events/messageUpdate.js
 */
'use strict';

import loggerService from '../services/loggerService.js';
import Logger from '../utils/logger.js';

export default {
    name: 'messageUpdate',

    async execute(oldMessage, newMessage) {
        try {
            if (oldMessage.partial) {
                try {
                    await oldMessage.fetch();
                } catch {
                    return;
                }
            }
            if (newMessage.partial) {
                try {
                    await newMessage.fetch();
                } catch {
                    return;
                }
            }

            if (newMessage.author?.bot) return;
            if (!newMessage.guild) return;

            // Ignorar si el contenido no cambió (p.ej. embed se resolvió)
            if (oldMessage.content === newMessage.content) return;

            const payload = loggerService._buildEventPayload('MESSAGE_EDIT', {
                user: newMessage.author.tag,
                userId: newMessage.author.id,
                channel: newMessage.channel.toString(),
                messageUrl: newMessage.url,
                oldContent: oldMessage.content?.slice(0, 1020) || '`[vacío]`',
                newContent: newMessage.content?.slice(0, 1020) || '`[vacío]`',
                avatar: newMessage.author.displayAvatarURL(),
            });

            await loggerService.dispatchLog(newMessage.guild, 'MESSAGE_EDIT', payload);
        } catch (err) {
            Logger.error(`[messageUpdate] ${err.message}`);
        }
    },
};
