import { ChannelType, PermissionFlagsBits, SlashCommandBuilder, type ChatInputCommandInteraction } from 'discord.js';
import { resolveLocale } from '@split/core';
import { t } from '../../i18n/messages.js';
import tempVoiceService from '../../services/tempVoiceService.js';
import EmbedUtils from '../../utils/embeds.js';

export default {
    data: new SlashCommandBuilder()
        .setName('tempvoice')
        .setDescription('Salas de voz temporales (crea una sala al entrar a un canal)')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
        .setDMPermission(false)
        .addSubcommand((s) =>
            s
                .setName('configurar')
                .setDescription('Activa las salas temporales')
                .addChannelOption((o) =>
                    o
                        .setName('canal')
                        .setDescription('Canal de voz "Crear sala"')
                        .addChannelTypes(ChannelType.GuildVoice)
                        .setRequired(true),
                )
                .addChannelOption((o) =>
                    o
                        .setName('categoria')
                        .setDescription('Categoría donde crear las salas')
                        .addChannelTypes(ChannelType.GuildCategory),
                )
                .addStringOption((o) =>
                    o
                        .setName('nombre')
                        .setDescription('Nombre de las salas. Usa {user}. Ej: Sala de {user}')
                        .setMaxLength(80),
                ),
        )
        .addSubcommand((s) => s.setName('desactivar').setDescription('Desactiva las salas temporales'))
        .addSubcommand((s) => s.setName('estado').setDescription('Muestra la configuración actual')),

    category: 'Moderación',
    cooldown: 3,

    async execute(interaction: ChatInputCommandInteraction<'cached'>) {
        await interaction.deferReply({ flags: 64 });
        const locale = resolveLocale(interaction.guildLocale);
        const core = tempVoiceService.core;
        const sub = interaction.options.getSubcommand();
        const title = t(locale, 'tempvoice.title');

        if (sub === 'estado') {
            const s = await core.finder.settings(interaction.guildId);
            const active = (await core.finder.channels(interaction.guildId)).length;
            const text =
                s.enabled && s.triggerChannelId
                    ? t(locale, 'tempvoice.status_on', {
                          trigger: s.triggerChannelId,
                          template: s.nameTemplate,
                          active,
                      })
                    : t(locale, 'tempvoice.status_off');
            return interaction.editReply({ embeds: [EmbedUtils.createInfoEmbed(title, text)] });
        }

        if (sub === 'desactivar') {
            await core.configure.execute({ guildId: interaction.guildId, enabled: false });
            return interaction.editReply({
                embeds: [EmbedUtils.createSuccessEmbed(title, t(locale, 'tempvoice.disabled'))],
            });
        }

        const me = interaction.guild.members.me;
        if (
            !me?.permissions.has(PermissionFlagsBits.ManageChannels) ||
            !me.permissions.has(PermissionFlagsBits.MoveMembers)
        ) {
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed(
                        t(locale, 'common.error_title'),
                        t(locale, 'tempvoice.err.BOT_PERMISSIONS'),
                    ),
                ],
            });
        }
        const trigger = interaction.options.getChannel('canal', true);
        const result = await core.configure.execute({
            guildId: interaction.guildId,
            enabled: true,
            triggerChannelId: trigger.id,
            categoryId: interaction.options.getChannel('categoria')?.id ?? null,
            nameTemplate: interaction.options.getString('nombre') ?? undefined,
        });
        if (!result.ok) {
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed(
                        t(locale, 'common.error_title'),
                        t(locale, `tempvoice.err.${result.error}`),
                    ),
                ],
            });
        }
        return interaction.editReply({
            embeds: [EmbedUtils.createSuccessEmbed(title, t(locale, 'tempvoice.enabled', { trigger: trigger.id }))],
        });
    },
};
