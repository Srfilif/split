import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import ModerationService from '../../services/ModerationService.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('warn')
        .setDescription('⚠️ Advierte a un usuario')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption((opt) => opt.setName('usuario').setDescription('Usuario a advertir').setRequired(true))
        .addStringOption((opt) => opt.setName('razon').setDescription('Razón de la advertencia').setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: false });

        const target = interaction.options.getMember('usuario');
        const reason = interaction.options.getString('razon') ?? 'Sin razón especificada';
        const executor = interaction.member;

        // Validaciones
        if (!target) {
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed(
                        'Usuario no encontrado',
                        'No se pudo encontrar ese usuario en el servidor.',
                    ),
                ],
            });
        }
        if (target.id === executor.id) {
            return interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Acción inválida', 'No puedes advertirte a ti mismo.')],
            });
        }
        if (target.id === interaction.client.user.id) {
            return interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Acción inválida', 'No puedes advertir al bot.')],
            });
        }
        if (target.roles.highest.position >= executor.roles.highest.position) {
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed(
                        'Sin permisos',
                        'No puedes advertir a alguien con igual o mayor rango.',
                    ),
                ],
            });
        }

        try {
            const { moderationCase, autoAction } = await ModerationService.warnUser({
                guildId: interaction.guildId,
                userId: target.id,
                executorId: executor.id,
                reason,
                channelId: interaction.channelId,
            });

            const totalWarns = await ModerationService.countWarnings(interaction.guildId, target.id);
            const config = await ModerationService.getConfig(interaction.guildId);

            // DM al usuario
            try {
                await target.send({
                    embeds: [
                        EmbedUtils.createWarningEmbed(
                            `Has recibido una advertencia en ${interaction.guild.name}`,
                            `**Razón:** ${reason}\n**Caso:** #${moderationCase.caseNumber}\n**Advertencias activas:** ${totalWarns}/${config.warnLimit}`,
                        ),
                    ],
                });
            } catch (_) {
                /* DMs cerrados */
            }

            // Embed principal
            const embed = EmbedUtils.createWarningEmbed(
                'Advertencia aplicada',
                `${target} ha recibido una advertencia.`,
            ).addFields(
                { name: '👤 Usuario', value: `${target} (${target.id})`, inline: true },
                { name: '🔨 Moderador', value: `${executor}`, inline: true },
                { name: '📋 Caso', value: `#${moderationCase.caseNumber}`, inline: true },
                { name: '📝 Razón', value: reason, inline: false },
                { name: '⚠️ Warns activos', value: `${totalWarns}/${config.warnLimit}`, inline: true },
            );

            await interaction.editReply({ embeds: [embed] });

            // Auto-acción
            if (autoAction) {
                await _applyAutoAction(interaction, target, autoAction);
            }

            Logger.command(executor.user.tag, 'warn', interaction.guild.name);
        } catch (err) {
            Logger.error(`[warn] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'Ocurrió un error al aplicar la advertencia.')],
            });
        }
    },
};

async function _applyAutoAction(interaction, target, autoAction) {
    const { action, duration, caseNumber } = autoAction;
    let actionText = '';

    try {
        switch (action) {
            case 'TIMEOUT':
                await target.timeout((duration ?? 600) * 1000, 'Auto-acción: límite de warns alcanzado');
                actionText = `⏱️ Timeout de ${_formatDuration(duration ?? 600)} aplicado.`;
                break;
            case 'KICK':
                await target.kick('Auto-acción: límite de warns alcanzado');
                actionText = '👢 Usuario expulsado del servidor.';
                break;
            case 'BAN':
                await target.ban({ reason: 'Auto-acción: límite de warns alcanzado' });
                actionText = '🔨 Usuario baneado del servidor.';
                break;
        }

        await interaction.followUp({
            embeds: [
                EmbedUtils.createErrorEmbed(
                    `🤖 Auto-Acción ejecutada (Caso #${caseNumber})`,
                    `${target} alcanzó el límite de advertencias.\n${actionText}`,
                ),
            ],
        });
    } catch (err) {
        Logger.error(`[warn] Auto-acción fallida: ${err.message}`);
    }
}

function _formatDuration(seconds) {
    if (seconds < 60) return `${seconds}s`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
    return `${Math.floor(seconds / 3600)}h`;
}
