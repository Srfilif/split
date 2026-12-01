import type { MessageReaction, PartialMessageReaction, PartialUser, User } from 'discord.js';
import starboardService from '../services/starboardService.js';
import Logger from '../utils/logger.js';

export default {
    name: 'messageReactionAdd',
    description: 'Reacción añadida (starboard)',

    async execute(reaction: MessageReaction | PartialMessageReaction, user: User | PartialUser) {
        if (user.bot) return;
        try {
            await starboardService.handleReaction(reaction, user);
        } catch (error) {
            Logger.error(`[messageReactionAdd] starboard: ${(error as Error).message}`);
        }
    },
};
