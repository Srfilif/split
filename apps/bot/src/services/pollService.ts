/**
 * Fachada de encuestas: reglas en @split/core; render y botones de Discord aquí.
 */
import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder,
    type ButtonInteraction,
    type GuildTextBasedChannel,
} from 'discord.js';
import { buildPollCustomId, createPollsModule, parsePollCustomId, progressBar, resolveLocale } from '@split/core';
import type { PollData, PollTally } from '@split/core';
import db from '../database/index.js';
import { t, type Locale } from '../i18n/messages.js';
import Logger from '../utils/logger.js';

let mod: ReturnType<typeof createPollsModule> | null = null;

function ctx() {
    if (!mod) mod = createPollsModule({ prisma: db.getPrisma() });
    return mod;
}

/** Embed de la encuesta con barras de resultados. */
export function buildPollEmbed(poll: PollData, tally: PollTally, locale: Locale) {
    const lines = tally.options.map(
        (o) => `**${o.index + 1}. ${o.label}**\n${progressBar(o.percent)} ${o.percent}% (${o.votes})`,
    );
    return new EmbedBuilder()
        .setTitle(`📊 ${poll.question}`)
        .setDescription(lines.join('\n\n'))
        .setColor(poll.closed ? 0x747f8d : 0x5865f2)
        .setFooter({
            text: `${t(locale, poll.closed ? 'poll.footer_closed' : 'poll.footer_open', { id: poll.id })} · ${t(locale, 'poll.votes', { count: tally.total })}`,
        });
}

export function buildPollButtons(poll: PollData) {
    const row = new ActionRowBuilder<ButtonBuilder>();
    poll.options.forEach((label, index) => {
        row.addComponents(
            new ButtonBuilder()
                .setCustomId(buildPollCustomId(poll.id, index))
                .setLabel(`${index + 1}. ${label}`.slice(0, 80))
                .setStyle(ButtonStyle.Primary)
                .setDisabled(poll.closed),
        );
    });
    return [row];
}

class PollService {
    /** Inyecta un módulo alternativo (tests). */
    useModule(custom: ReturnType<typeof createPollsModule> | null) {
        mod = custom;
    }

    get core() {
        return ctx();
    }

    async publish(poll: PollData, channel: GuildTextBasedChannel, locale: Locale) {
        const tally = (await ctx().finder.results(poll.guildId, poll.id))?.tally;
        if (!tally) return null;
        const message = await channel.send({
            embeds: [buildPollEmbed(poll, tally, locale)],
            components: buildPollButtons(poll),
        });
        await ctx().polls.setMessageId(poll.id, message.id);
        return message;
    }

    /** Maneja un clic de voto. Devuelve true si el customId era de encuestas. */
    async handleButton(interaction: ButtonInteraction): Promise<boolean> {
        const ref = parsePollCustomId(interaction.customId);
        if (!ref || !interaction.inCachedGuild()) return false;
        const locale = resolveLocale(interaction.guildLocale);
        const result = await ctx().vote.execute({
            guildId: interaction.guildId,
            pollId: ref.pollId,
            userId: interaction.user.id,
            optionIndex: ref.optionIndex,
        });
        if (!result.ok) {
            await interaction.reply({ content: t(locale, `poll.err.${result.error}`), flags: 64 });
            return true;
        }
        await interaction.update({
            embeds: [buildPollEmbed(result.value.poll, result.value.tally, locale)],
            components: buildPollButtons(result.value.poll),
        });
        Logger.debug(`[Polls] voto de ${interaction.user.id} en #${ref.pollId}`);
        return true;
    }
}

export default new PollService();
