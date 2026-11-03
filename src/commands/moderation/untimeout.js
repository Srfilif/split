const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const ModerationService = require('../../services/ModerationService');
const EmbedUtils = require('../../utils/embeds');

const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('untimeout')
        .setDescription('🔊 Elimina el timeout de un usuario')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption(opt =>
            opt.setName('usuario').setDescription('Usuario a liberar del timeout').setRequired(true))
        .addStringOption(opt =>
            opt.setName('razon').setDescription('Razón').setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply();

        const target   = interaction.options.getMember('usuario');
        const reason   = interaction.options.getString('razon') ?? 'Sin razón especificada';
        const executor = interaction.member;

        if (!target)
            return _err(interaction, 'No se encontró al usuario en el servidor.');

        if (!target.isCommunicationDisabled()) {
            return interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Sin timeout activo', `${target} no tiene ningún timeout activo.`)],
            });
        }

        try {
            await target.timeout(null, reason);

            const moderationCase = await ModerationService.untimeoutUser({
                guildId: interaction.guildId,
                userId: target.id,
                executorId: executor.id,
                reason,
                channelId: interaction.channelId,
            });

            await interaction.editReply({
                embeds: [
                    EmbedUtils.createSuccessEmbed('Timeout eliminado', `El timeout de ${target} ha sido eliminado.`)
                        .addFields(
                            { name: '👤 Usuario',    value: `${target.user.tag} (${target.id})`, inline: true },
                            { name: '🔨 Moderador', value: `${executor}`,                         inline: true },
                            { name: '📋 Caso',      value: `#${moderationCase.caseNumber}`,       inline: true },
                            { name: '📝 Razón',     value: reason,                                inline: false },
                        ),
                ],
            });

            Logger.command(executor.user.tag, 'untimeout', interaction.guild.name);
        } catch (err) {
            Logger.error(`[untimeout] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo eliminar el timeout.')],
            });
        }
    },
};

function _err(interaction, msg) {
    return interaction.editReply({ embeds: [EmbedUtils.createErrorEmbed('Acción inválida', msg)] });
}