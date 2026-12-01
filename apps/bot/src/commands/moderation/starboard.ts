import { ChannelType, PermissionFlagsBits, SlashCommandBuilder, type ChatInputCommandInteraction } from 'discord.js';
import { resolveLocale } from '@split/core';
import { t } from '../../i18n/messages.js';
import starboardService from '../../services/starboardService.js';
import EmbedUtils from '../../utils/embeds.js';

export default {
    data: new SlashCommandBuilder()
        .setName('starboard')
        .setDescription('Destaca los mensajes con más ⭐')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setDMPermission(false)
        .addSubcommand((s) =>
            s
                .setName('configurar')
                .setDescription('Activa el starboard en un canal')
                .addChannelOption((o) =>
                    o
                        .setName('canal')
                        .setDescription('Canal destacado')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true),
                )
                .addIntegerOption((o) =>
                    o
                        .setName('umbral')
                        .setDescription('⭐ necesarias (1-25, por defecto 3)')
                        .setMinValue(1)
                        .setMaxValue(25),
                )
                .addBooleanOption((o) => o.setName('autoestrella').setDescription('¿Cuenta la estrella del autor?')),
        )
        .addSubcommand((s) => s.setName('desactivar').setDescription('Desactiva el starboard'))
        .addSubcommand((s) => s.setName('estado').setDescription('Muestra la configuración actual')),

    category: 'Moderación',
    cooldown: 3,

    async execute(interaction: ChatInputCommandInteraction<'cached'>) {
        await interaction.deferReply({ flags: 64 });
        const locale = resolveLocale(interaction.guildLocale);
        const core = starboardService.core;
        const sub = interaction.options.getSubcommand();

        if (sub === 'estado') {
            const s = await core.finder.settings(interaction.guildId);
            const text =
                s.enabled && s.channelId
                    ? t(locale, 'starboard.status_on', {
                          channel: s.channelId,
                          threshold: s.threshold,
                          self: t(locale, s.allowSelfStar ? 'common.yes' : 'common.no'),
                      })
                    : t(locale, 'starboard.status_off');
            return interaction.editReply({ embeds: [EmbedUtils.createInfoEmbed(t(locale, 'starboard.title'), text)] });
        }

        if (sub === 'desactivar') {
            await core.configure.execute({ guildId: interaction.guildId, enabled: false });
            return interaction.editReply({
                embeds: [EmbedUtils.createSuccessEmbed(t(locale, 'starboard.title'), t(locale, 'starboard.disabled'))],
            });
        }

        const channel = interaction.options.getChannel('canal', true);
        const result = await core.configure.execute({
            guildId: interaction.guildId,
            channelId: channel.id,
            enabled: true,
            threshold: interaction.options.getInteger('umbral') ?? undefined,
            allowSelfStar: interaction.options.getBoolean('autoestrella') ?? undefined,
        });
        if (!result.ok) {
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed(
                        t(locale, 'common.error_title'),
                        t(locale, `starboard.err.${result.error}`),
                    ),
                ],
            });
        }
        return interaction.editReply({
            embeds: [
                EmbedUtils.createSuccessEmbed(
                    t(locale, 'starboard.title'),
                    t(locale, 'starboard.enabled', { channel: channel.id, threshold: result.value.threshold }),
                ),
            ],
        });
    },
};
