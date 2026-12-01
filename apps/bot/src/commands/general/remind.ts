import { SlashCommandBuilder, type ChatInputCommandInteraction } from 'discord.js';
import { resolveLocale } from '@split/core';
import { t } from '../../i18n/messages.js';
import reminderService from '../../services/reminderService.js';
import durationParser from '../../utils/durationParser.js';
import EmbedUtils from '../../utils/embeds.js';

const { parseDuration } = durationParser;

const unix = (date: Date) => Math.floor(date.getTime() / 1000);

export default {
    data: new SlashCommandBuilder()
        .setName('remind')
        .setDescription('Recordatorios personales')
        .addSubcommand((s) =>
            s
                .setName('crear')
                .setDescription('Te recuerdo algo más tarde (te escribo por DM)')
                .addStringOption((o) =>
                    o.setName('en').setDescription('Cuándo: 30m, 2h, 1d 12h...').setRequired(true).setMaxLength(30),
                )
                .addStringOption((o) =>
                    o.setName('mensaje').setDescription('Qué quieres recordar').setRequired(true).setMaxLength(500),
                ),
        )
        .addSubcommand((s) => s.setName('lista').setDescription('Tus recordatorios pendientes'))
        .addSubcommand((s) =>
            s
                .setName('cancelar')
                .setDescription('Cancela un recordatorio')
                .addIntegerOption((o) => o.setName('id').setDescription('ID del recordatorio').setRequired(true)),
        ),

    category: 'General',
    cooldown: 3,

    async execute(interaction: ChatInputCommandInteraction) {
        await interaction.deferReply({ flags: 64 });
        const locale = resolveLocale(interaction.locale);
        const core = reminderService.core;
        const sub = interaction.options.getSubcommand();
        const error = (key: string) =>
            interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed(t(locale, 'common.error_title'), t(locale, `remind.err.${key}`))],
            });

        if (sub === 'lista') {
            const list = await core.finder.list(interaction.user.id);
            const text = list.length
                ? list.map((r) => `**#${r.id}** <t:${unix(r.dueAt)}:R> — ${r.message}`).join('\n')
                : t(locale, 'remind.list_empty');
            return interaction.editReply({
                embeds: [EmbedUtils.createInfoEmbed(t(locale, 'remind.list_title', { count: list.length }), text)],
            });
        }

        if (sub === 'cancelar') {
            const result = await core.cancel.execute({
                userId: interaction.user.id,
                reminderId: interaction.options.getInteger('id', true),
            });
            if (!result.ok) return error(result.error);
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createSuccessEmbed(
                        t(locale, 'remind.cancelled_title'),
                        t(locale, 'remind.cancelled_body'),
                    ),
                ],
            });
        }

        const delay = parseDuration(interaction.options.getString('en', true));
        if (delay === null) return error('INVALID_DELAY');
        const result = await core.create.execute({
            userId: interaction.user.id,
            guildId: interaction.guildId,
            channelId: interaction.channelId,
            delaySeconds: delay,
            message: interaction.options.getString('mensaje', true),
        });
        if (!result.ok) return error(result.error);
        return interaction.editReply({
            embeds: [
                EmbedUtils.createSuccessEmbed(
                    t(locale, 'remind.created_title'),
                    t(locale, 'remind.created_body', {
                        id: result.value.id,
                        when: `<t:${unix(result.value.dueAt)}:R>`,
                    }),
                ),
            ],
        });
    },
};
