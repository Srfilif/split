import { ChannelType, PermissionFlagsBits, SlashCommandBuilder, type ChatInputCommandInteraction } from 'discord.js';
import { resolveLocale } from '@split/core';
import { t } from '../../i18n/messages.js';
import antiRaidService from '../../services/antiRaidService.js';
import EmbedUtils from '../../utils/embeds.js';

export default {
    data: new SlashCommandBuilder()
        .setName('antiraid')
        .setDescription('Protección contra oleadas de entradas (raids)')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .setDMPermission(false)
        .addSubcommand((s) =>
            s
                .setName('configurar')
                .setDescription('Activa o ajusta el antiraid')
                .addIntegerOption((o) =>
                    o
                        .setName('entradas')
                        .setDescription('Entradas que disparan la alerta (2-50, por defecto 5)')
                        .setMinValue(2)
                        .setMaxValue(50),
                )
                .addIntegerOption((o) =>
                    o
                        .setName('segundos')
                        .setDescription('Ventana de tiempo (3-120 s, por defecto 10)')
                        .setMinValue(3)
                        .setMaxValue(120),
                )
                .addStringOption((o) =>
                    o
                        .setName('accion')
                        .setDescription('Qué hacer con los recién llegados de la oleada')
                        .addChoices(
                            { name: 'Solo avisar', value: 'ALERT' },
                            { name: 'Silenciar 1 hora', value: 'TIMEOUT' },
                            { name: 'Expulsar', value: 'KICK' },
                        ),
                )
                .addChannelOption((o) =>
                    o.setName('alertas').setDescription('Canal donde avisar').addChannelTypes(ChannelType.GuildText),
                ),
        )
        .addSubcommand((s) => s.setName('desactivar').setDescription('Desactiva el antiraid'))
        .addSubcommand((s) => s.setName('estado').setDescription('Muestra la configuración actual')),

    category: 'Moderación',
    cooldown: 3,

    async execute(interaction: ChatInputCommandInteraction<'cached'>) {
        await interaction.deferReply({ flags: 64 });
        const locale = resolveLocale(interaction.guildLocale);
        const core = antiRaidService.core;
        const sub = interaction.options.getSubcommand();
        const title = t(locale, 'antiraid.title');

        if (sub === 'estado') {
            const s = await core.finder.settings(interaction.guildId);
            const text = s.enabled
                ? t(locale, 'antiraid.status_on', {
                      threshold: s.joinThreshold,
                      seconds: s.windowSeconds,
                      action: t(locale, `antiraid.action.${s.action}`),
                      channel: s.alertChannelId ? `<#${s.alertChannelId}>` : '—',
                  })
                : t(locale, 'antiraid.status_off');
            return interaction.editReply({ embeds: [EmbedUtils.createInfoEmbed(title, text)] });
        }

        if (sub === 'desactivar') {
            await core.configure.execute({ guildId: interaction.guildId, enabled: false });
            return interaction.editReply({
                embeds: [EmbedUtils.createSuccessEmbed(title, t(locale, 'antiraid.disabled'))],
            });
        }

        const me = interaction.guild.members.me;
        const action = interaction.options.getString('accion') ?? undefined;
        const needed =
            action === 'KICK'
                ? PermissionFlagsBits.KickMembers
                : action === 'TIMEOUT'
                  ? PermissionFlagsBits.ModerateMembers
                  : null;
        if (needed !== null && !me?.permissions.has(needed)) {
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed(
                        t(locale, 'common.error_title'),
                        t(locale, `antiraid.err.BOT_PERMISSIONS_${action}`),
                    ),
                ],
            });
        }
        const result = await core.configure.execute({
            guildId: interaction.guildId,
            enabled: true,
            joinThreshold: interaction.options.getInteger('entradas') ?? undefined,
            windowSeconds: interaction.options.getInteger('segundos') ?? undefined,
            action,
            alertChannelId: interaction.options.getChannel('alertas')?.id ?? undefined,
        });
        if (!result.ok) {
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed(
                        t(locale, 'common.error_title'),
                        t(locale, `antiraid.err.${result.error}`),
                    ),
                ],
            });
        }
        const s = result.value;
        return interaction.editReply({
            embeds: [
                EmbedUtils.createSuccessEmbed(
                    title,
                    t(locale, 'antiraid.enabled', {
                        threshold: s.joinThreshold,
                        seconds: s.windowSeconds,
                        action: t(locale, `antiraid.action.${s.action}`),
                    }),
                ),
            ],
        });
    },
};
