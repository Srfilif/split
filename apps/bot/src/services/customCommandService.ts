/**
 * Fachada de comandos personalizados: reglas en @split/core, envío en Discord aquí.
 */
import type { Message } from 'discord.js';
import { createCustomCommandsModule } from '@split/core';
import db from '../database/index.js';
import Logger from '../utils/logger.js';

let mod: ReturnType<typeof createCustomCommandsModule> | null = null;

function ctx() {
    if (!mod) mod = createCustomCommandsModule({ prisma: db.getPrisma() });
    return mod;
}

class CustomCommandService {
    /** Inyecta un módulo alternativo (tests). */
    useModule(custom: ReturnType<typeof createCustomCommandsModule> | null) {
        mod = custom;
    }

    get core() {
        return ctx();
    }

    /** Responde si el mensaje es un comando personalizado. Devuelve true si respondió. */
    async handleMessage(message: Message): Promise<boolean> {
        if (!message.inGuild() || !message.content.startsWith('!')) return false;
        try {
            const reply = await ctx().respond.execute({
                guildId: message.guildId,
                content: message.content,
                context: {
                    user: `<@${message.author.id}>`,
                    username: message.author.username,
                    server: message.guild.name,
                },
            });
            if (!reply) return false;
            // Sin menciones: un comando personalizado nunca debe poder hacer ping masivo.
            await message.channel.send({ content: reply, allowedMentions: { parse: [], users: [message.author.id] } });
            return true;
        } catch (err) {
            Logger.warn(`[CustomCommands] ${(err as Error).message}`);
            return false;
        }
    }
}

export default new CustomCommandService();
