import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('unlock')
        .setDescription('🔓 Desbloquea este canal (restaura el envío de mensajes)')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
        .addStringOption((opt) => opt.setName('razon').setDescription('Razón del desbloqueo').setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply();

        const reason = interaction.options.getString('razon') ?? 'Sin razón especificada';
        const channel = interaction.channel;
        const everyone = interaction.guild.roles.everyone;

        try {
            const perms = channel.permissionsFor(everyone);
            if (perms.has('SendMessages') !== false) return _err(interaction, 'Este canal no está bloqueado.');

            await channel.permissionOverwrites.edit(
                everyone,
                {
                    SendMessages: null,
                    SendMessagesInThreads: null,
                    CreatePublicThreads: null,
                    CreatePrivateThreads: null,
                },
                { reason: `[Unlock] ${reason} — por ${interaction.user.tag}` },
            );

            await interaction.editReply({
                embeds: [
                    EmbedUtils.createSuccessEmbed(
                        'Canal desbloqueado',
                        `🔓 ${channel} ha sido desbloqueado.`,
                    ).addFields(
                        { name: '🔨 Moderador', value: `${interaction.member}`, inline: true },
                        { name: '📝 Razón', value: reason, inline: false },
                    ),
                ],
            });

            Logger.command(interaction.user.tag, 'unlock', interaction.guild.name);
        } catch (err) {
            Logger.error(`[unlock] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo desbloquear el canal.')],
            });
        }
    },
};

function _err(interaction, msg) {
    return interaction.editReply({ embeds: [EmbedUtils.createErrorEmbed('Acción inválida', msg)] });
}
