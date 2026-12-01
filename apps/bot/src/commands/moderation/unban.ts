import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import ModerationService from '../../services/ModerationService.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('unban')
        .setDescription('🔓 Desbanea a un usuario del servidor por su ID')
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
        .addStringOption((opt) => opt.setName('id').setDescription('ID del usuario a desbanear').setRequired(true))
        .addStringOption((opt) => opt.setName('razon').setDescription('Razón del desbaneo').setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply();

        const userId = interaction.options.getString('id')?.trim();
        const reason = interaction.options.getString('razon') ?? 'Sin razón especificada';
        const executor = interaction.member;

        // Validar que sea una ID de nieve válida
        if (!/^\d{17,20}$/.test(userId))
            return _err(interaction, 'La ID no es válida. Debe ser una ID de Discord (17–20 dígitos).');

        try {
            // Verificar que exista el ban
            let ban;
            try {
                ban = await interaction.guild.bans.fetch(userId);
            } catch (_) {
                return _err(interaction, 'Ese usuario no está baneado en este servidor.');
            }

            const user = ban.user;

            await interaction.guild.bans.remove(userId, `${reason} — por ${executor.user.tag}`);

            const moderationCase = await ModerationService.unbanUser({
                guildId: interaction.guildId,
                userId,
                executorId: executor.id,
                reason,
            });

            // Cancelar tempban activo (si existe) para que el scheduler no lo reprocese
            let cancelledTempBan: { expiresAt: Date | string } | null = null;
            try {
                cancelledTempBan = await ModerationService.cancelTempBan(interaction.guildId, userId);
            } catch (tbErr) {
                Logger.warn(`[unban] No se pudo cancelar el tempban de ${userId}: ${tbErr.message}`);
            }

            await interaction.editReply({
                embeds: [
                    EmbedUtils.createSuccessEmbed(
                        'Usuario desbaneado',
                        `**${user.tag}** ha sido desbaneado.`,
                    ).addFields(
                        { name: '👤 Usuario', value: `${user.tag} (${user.id})`, inline: true },
                        { name: '🔨 Moderador', value: `${executor}`, inline: true },
                        { name: '📋 Caso', value: `#${moderationCase.caseNumber}`, inline: true },
                        { name: '📝 Razón', value: reason, inline: false },
                        ...(cancelledTempBan
                            ? [
                                  {
                                      name: '⏳ Ban temporal',
                                      value: `Cancelado (expiraba <t:${Math.floor(new Date(cancelledTempBan.expiresAt).getTime() / 1000)}:R>)`,
                                      inline: false,
                                  },
                              ]
                            : []),
                    ),
                ],
            });

            try {
                await user.send({
                    embeds: [
                        EmbedUtils.createInfoEmbed(
                            `Fuiste desbaneado de ${interaction.guild.name}`,
                            `**Razón:** ${reason}`,
                        ),
                    ],
                });
            } catch (_) {
                /* DMs cerrados */
            }

            Logger.command(executor.user.tag, 'unban', interaction.guild.name);
        } catch (err) {
            Logger.error(`[unban] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo ejecutar el desbaneo.')],
            });
        }
    },
};

function _err(interaction, msg) {
    return interaction.editReply({ embeds: [EmbedUtils.createErrorEmbed('Acción inválida', msg)] });
}
