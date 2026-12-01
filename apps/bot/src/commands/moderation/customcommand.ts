import { PermissionFlagsBits, SlashCommandBuilder, type ChatInputCommandInteraction } from 'discord.js';
import { resolveLocale } from '@split/core';
import { t } from '../../i18n/messages.js';
import customCommandService from '../../services/customCommandService.js';
import EmbedUtils from '../../utils/embeds.js';

export default {
    data: new SlashCommandBuilder()
        .setName('customcommand')
        .setDescription('Comandos personalizados del servidor (se usan con !nombre)')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setDMPermission(false)
        .addSubcommand((s) =>
            s
                .setName('crear')
                .setDescription('Crea un comando. Variables: {user}, {username}, {server}')
                .addStringOption((o) =>
                    o.setName('nombre').setDescription('Nombre (sin !)').setRequired(true).setMaxLength(32),
                )
                .addStringOption((o) =>
                    o.setName('respuesta').setDescription('Texto de respuesta').setRequired(true).setMaxLength(2000),
                ),
        )
        .addSubcommand((s) =>
            s
                .setName('eliminar')
                .setDescription('Elimina un comando')
                .addStringOption((o) =>
                    o.setName('nombre').setDescription('Nombre (sin !)').setRequired(true).setMaxLength(32),
                ),
        )
        .addSubcommand((s) => s.setName('lista').setDescription('Lista los comandos del servidor')),

    category: 'Moderación',
    cooldown: 3,

    async execute(interaction: ChatInputCommandInteraction<'cached'>) {
        await interaction.deferReply({ flags: 64 });
        const locale = resolveLocale(interaction.guildLocale);
        const core = customCommandService.core;
        const guildId = interaction.guildId;
        const sub = interaction.options.getSubcommand();

        if (sub === 'lista') {
            const list = await core.finder.list(guildId);
            const text = list.length
                ? list.map((c) => `\`!${c.name}\``).join(' · ')
                : t(locale, 'customcommand.list_empty');
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createInfoEmbed(t(locale, 'customcommand.list_title', { count: list.length }), text),
                ],
            });
        }

        const name = interaction.options.getString('nombre', true);
        const result =
            sub === 'crear'
                ? await core.create.execute({
                      guildId,
                      name,
                      response: interaction.options.getString('respuesta', true),
                      createdBy: interaction.user.id,
                  })
                : await core.remove.execute({ guildId, name });

        if (!result.ok) {
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed(
                        t(locale, 'common.error_title'),
                        t(locale, `customcommand.err.${result.error}`),
                    ),
                ],
            });
        }
        const label = t(locale, sub === 'crear' ? 'customcommand.created' : 'customcommand.deleted');
        const shown = typeof result.value === 'string' ? result.value : result.value.name;
        return interaction.editReply({ embeds: [EmbedUtils.createSuccessEmbed(label, `\`!${shown}\``)] });
    },
};
