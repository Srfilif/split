import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { canManageRole } from '@split/core';
import autoRolesService, { autoRolesStore } from '../../services/autoRolesService.js';
import durationParser from '../../utils/durationParser.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

const MIN_SECONDS = 60;
const MAX_SECONDS = 365 * 24 * 3600;

export default {
    data: new SlashCommandBuilder()
        .setName('temprole')
        .setDescription('⏳ Roles temporales: se quitan solos al cumplirse el tiempo')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
        .setDMPermission(false)
        .addSubcommand((sub) =>
            sub
                .setName('dar')
                .setDescription('Da un rol durante un tiempo')
                .addUserOption((o) => o.setName('usuario').setDescription('Miembro').setRequired(true))
                .addRoleOption((o) => o.setName('rol').setDescription('Rol a dar').setRequired(true))
                .addStringOption((o) =>
                    o.setName('duracion').setDescription('Ej.: 30m, 2h, 7d, 1d12h').setRequired(true),
                )
                .addStringOption((o) => o.setName('motivo').setDescription('Motivo (opcional)').setMaxLength(200)),
        )
        .addSubcommand((sub) =>
            sub
                .setName('quitar')
                .setDescription('Quita un rol temporal ahora y cancela su vencimiento')
                .addUserOption((o) => o.setName('usuario').setDescription('Miembro').setRequired(true))
                .addRoleOption((o) => o.setName('rol').setDescription('Rol').setRequired(true)),
        )
        .addSubcommand((sub) =>
            sub
                .setName('lista')
                .setDescription('Cambios de rol pendientes de un miembro')
                .addUserOption((o) => o.setName('usuario').setDescription('Miembro').setRequired(true)),
        ),

    category: 'Moderación',
    cooldown: 3,

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();
        const user = interaction.options.getUser('usuario');
        const member = await interaction.guild.members.fetch(user.id).catch(() => null);
        if (!member) {
            return interaction.reply({
                embeds: [EmbedUtils.createErrorEmbed('Miembro no encontrado', 'Ese usuario no está en el servidor.')],
                flags: MessageFlags.Ephemeral,
            });
        }

        if (sub === 'lista') {
            const rows = await autoRolesStore().listForUser(interaction.guildId, user.id);
            const text =
                rows.length === 0
                    ? 'No hay cambios de rol pendientes.'
                    : rows
                          .map(
                              (r) =>
                                  `${r.action === 'ADD' ? '➕ dar' : '➖ quitar'} <@&${r.roleId}> <t:${Math.floor(r.runAt.getTime() / 1000)}:R>`,
                          )
                          .join('\n');
            return interaction.reply({
                embeds: [EmbedUtils.createInfoEmbed(`Roles programados de ${user.username}`, text)],
                flags: MessageFlags.Ephemeral,
                allowedMentions: { parse: [] },
            });
        }

        const role = interaction.options.getRole('rol');
        const isOwner = interaction.guild.ownerId === interaction.user.id;
        if (!canManageRole(role.position, interaction.member.roles.highest.position, isOwner)) {
            return interaction.reply({
                embeds: [
                    EmbedUtils.createErrorEmbed(
                        'Jerarquía',
                        'Ese rol está al mismo nivel o por encima de tu rol más alto.',
                    ),
                ],
                flags: MessageFlags.Ephemeral,
            });
        }
        if (!autoRolesService.botCanManage(interaction.guild, interaction.guild.roles.cache.get(role.id))) {
            return interaction.reply({
                embeds: [
                    EmbedUtils.createErrorEmbed(
                        'No puedo gestionarlo',
                        'El rol es de integración o está por encima de mi rol más alto.',
                    ),
                ],
                flags: MessageFlags.Ephemeral,
            });
        }

        if (sub === 'quitar') {
            await autoRolesStore().cancel(interaction.guildId, user.id, role.id);
            await autoRolesService
                .apply(member, role.id, 'REMOVE', `Quitado por ${interaction.user.tag}`)
                .catch(() => undefined);
            return interaction.reply({
                embeds: [EmbedUtils.createSuccessEmbed('Rol quitado', `Se quitó ${role} a ${user}.`)],
                flags: MessageFlags.Ephemeral,
                allowedMentions: { parse: [] },
            });
        }

        const seconds = durationParser.parseDuration(interaction.options.getString('duracion'));
        if (seconds === null || seconds < MIN_SECONDS || seconds > MAX_SECONDS) {
            return interaction.reply({
                embeds: [
                    EmbedUtils.createErrorEmbed(
                        'Duración inválida',
                        'Usa entre 1 minuto y 365 días. Ejemplos: `30m`, `2h`, `7d`, `1d12h`.',
                    ),
                ],
                flags: MessageFlags.Ephemeral,
            });
        }
        const reason = interaction.options.getString('motivo') ?? 'Rol temporal';
        try {
            await autoRolesService.giveTemporary(
                member,
                role.id,
                seconds * 1000,
                `${reason} (por ${interaction.user.tag})`,
            );
        } catch (error) {
            Logger.warn(`[temprole] ${error.message}`);
            return interaction.reply({
                embeds: [EmbedUtils.createErrorEmbed('No se pudo', error.message)],
                flags: MessageFlags.Ephemeral,
            });
        }
        const until = Math.floor(Date.now() / 1000) + seconds;
        return interaction.reply({
            embeds: [
                EmbedUtils.createSuccessEmbed(
                    'Rol temporal',
                    `${user} tiene ${role} hasta <t:${until}:F> (<t:${until}:R>).`,
                ),
            ],
            flags: MessageFlags.Ephemeral,
            allowedMentions: { parse: [] },
        });
    },
};
