/**
 * Fachada de starboard: decisiones en @split/core; leer reacciones y publicar/editar/borrar en Discord aquí.
 */
import {
    EmbedBuilder,
    type Message,
    type MessageReaction,
    type PartialMessageReaction,
    type PartialUser,
    type User,
} from 'discord.js';
import { STAR_EMOJI, createStarboardModule, starTier } from '@split/core';
import type { StarboardEntryData } from '@split/core';
import db from '../database/index.js';
import Logger from '../utils/logger.js';

let mod: ReturnType<typeof createStarboardModule> | null = null;

function ctx() {
    if (!mod) mod = createStarboardModule({ prisma: db.getPrisma() });
    return mod;
}

export function buildStarboardEmbed(message: Message, count: number) {
    const embed = new EmbedBuilder()
        .setAuthor({ name: message.author.username, iconURL: message.author.displayAvatarURL() })
        .setDescription(message.content || null)
        .addFields({ name: '​', value: `[Ir al mensaje](${message.url})` })
        .setColor(0xffac33)
        .setTimestamp(message.createdAt);
    const image = message.attachments.find((a) => a.contentType?.startsWith('image/'));
    if (image) embed.setImage(image.url);
    return { content: `${starTier(count)} **${count}** | <#${message.channelId}>`, embeds: [embed] };
}

class StarboardService {
    /** Inyecta un módulo alternativo (tests). */
    useModule(custom: ReturnType<typeof createStarboardModule> | null) {
        mod = custom;
    }

    get core() {
        return ctx();
    }

    /** Procesa una reacción añadida o retirada. Devuelve la acción aplicada o null si no aplicaba. */
    async handleReaction(reaction: MessageReaction | PartialMessageReaction, _user: User | PartialUser) {
        if (reaction.emoji.name !== STAR_EMOJI) return null;
        const full = reaction.partial ? await reaction.fetch().catch(() => null) : reaction;
        const message = full
            ? full.message.partial
                ? await full.message.fetch().catch(() => null)
                : full.message
            : null;
        if (!full || !message || !message.inGuild() || message.author.bot) return null;

        const users = await full.users.fetch();
        const result = await ctx().handleChange.execute({
            guildId: message.guildId,
            sourceChannelId: message.channelId,
            sourceMessageId: message.id,
            authorId: message.author.id,
            starrerIds: users.filter((u) => !u.bot).map((u) => u.id),
        });
        if (result.ignored) return null;

        const channel = message.guild.channels.cache.get(result.channelId);
        if (!channel?.isTextBased()) return null;
        const { action, entry } = result;

        if (action.kind === 'post') {
            const sent = await channel.send(buildStarboardEmbed(message, action.count));
            await ctx().setMessage.execute({ entry, starboardMessageId: sent.id });
        } else if (action.kind === 'update' && entry.starboardMessageId) {
            await this.edit(channel, entry, message, action.count);
        } else if (action.kind === 'remove' && entry.starboardMessageId) {
            const old = await channel.messages.fetch(entry.starboardMessageId).catch(() => null);
            await old?.delete().catch(() => {});
            await ctx().setMessage.execute({ entry, starboardMessageId: null });
        }
        Logger.debug(`[Starboard] ${action.kind} ${message.id}`);
        return action;
    }

    private async edit(
        channel: { messages: { fetch(id: string): Promise<Message | null> } },
        entry: StarboardEntryData,
        message: Message,
        count: number,
    ) {
        if (!entry.starboardMessageId) return;
        const old = await channel.messages.fetch(entry.starboardMessageId).catch(() => null);
        await old?.edit(buildStarboardEmbed(message, count)).catch(() => {});
    }
}

export default new StarboardService();
