import { SlashCommandBuilder, type ChatInputCommandInteraction } from 'discord.js';
import { resolveLocale } from '@split/core';
import { t } from '../../i18n/messages.js';
import pollService, { buildPollButtons, buildPollEmbed } from '../../services/pollService.js';
import EmbedUtils from '../../utils/embeds.js';

const optionNames = ['opcion1', 'opcion2', 'opcion3', 'opcion4', 'opcion5'];

export default {
    data: new SlashCommandBuilder()
        .setName('poll')
        .setDescription('Encuestas con botones')
        .setDMPermission(false)
        .addSubcommand((s) => {
            s.setName('crear')
                .setDescription('Crea una encuesta (2 a 5 opciones)')
                .addStringOption((o) =>
                    o.setName('pregunta').setDescription('Pregunta').setRequired(true).setMaxLength(200),
                );
            optionNames.forEach((name, i) =>
                s.addStringOption((o) =>
                    o
                        .setName(name)
                        .setDescription(`Opción ${i + 1}`)
                        .setRequired(i < 2)
                        .setMaxLength(80),
                ),
            );
            return s;
        })
        .addSubcommand((s) =>
            s
                .setName('cerrar')
                .setDescription('Cierra una encuesta y muestra el resultado final')
                .addIntegerOption((o) => o.setName('id').setDescription('ID de la encuesta').setRequired(true)),
        ),

    category: 'General',
    cooldown: 5,

    async execute(interaction: ChatInputCommandInteraction<'cached'>) {
        const locale = resolveLocale(interaction.guildLocale);
        const sub = interaction.options.getSubcommand();
        const core = pollService.core;

        if (sub === 'crear') {
            await interaction.deferReply({ flags: 64 });
            const options = optionNames
                .map((name) => interaction.options.getString(name))
                .filter((value): value is string => value !== null);
            const result = await core.create.execute({
                guildId: interaction.guildId,
                channelId: interaction.channelId,
                createdBy: interaction.user.id,
                question: interaction.options.getString('pregunta', true),
                options,
            });
            if (!result.ok) {
                return interaction.editReply({
                    embeds: [
                        EmbedUtils.createErrorEmbed(
                            t(locale, 'common.error_title'),
                            t(locale, `poll.err.${result.error}`),
                        ),
                    ],
                });
            }
            const channel = interaction.channel;
            if (!channel) return interaction.editReply({ content: t(locale, 'poll.err.NO_CHANNEL') });
            await pollService.publish(result.value, channel, locale);
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createSuccessEmbed(
                        t(locale, 'poll.created_title'),
                        t(locale, 'poll.created_body', { id: result.value.id }),
                    ),
                ],
            });
        }

        // cerrar
        await interaction.deferReply({ flags: 64 });
        const pollId = interaction.options.getInteger('id', true);
        const found = await core.finder.results(interaction.guildId, pollId);
        const isOwner = found?.poll.createdBy === interaction.user.id;
        if (found && !isOwner && !interaction.memberPermissions.has('ManageMessages')) {
            return interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed(t(locale, 'common.error_title'), t(locale, 'poll.err.FORBIDDEN'))],
            });
        }
        const closed = await core.close.execute({ guildId: interaction.guildId, pollId });
        if (!closed.ok) {
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed(t(locale, 'common.error_title'), t(locale, `poll.err.${closed.error}`)),
                ],
            });
        }
        const { poll, tally } = closed.value;
        // Actualiza el mensaje original: botones desactivados y resultado final.
        const channel = interaction.guild.channels.cache.get(poll.channelId);
        if (channel?.isTextBased() && poll.messageId) {
            const message = await channel.messages.fetch(poll.messageId).catch(() => null);
            await message
                ?.edit({ embeds: [buildPollEmbed(poll, tally, locale)], components: buildPollButtons(poll) })
                .catch(() => {});
        }
        return interaction.editReply({
            embeds: [
                EmbedUtils.createSuccessEmbed(
                    t(locale, 'poll.closed_title'),
                    t(locale, 'poll.closed_body', { id: poll.id }),
                ),
            ],
        });
    },
};
