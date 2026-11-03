// ─── /ban ─────────────────────────────────────────────────────────────────────
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const ModerationService = require('../../services/ModerationService');
const EmbedUtils = require('../../utils/embeds');

const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('🔨 Banea a un usuario del servidor')
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
        .addUserOption(opt =>
            opt.setName('usuario').setDescription('Usuario a banear').setRequired(true))
        .addStringOption(opt =>
            opt.setName('razon').setDescription('Razón del ban').setRequired(false))
        .addIntegerOption(opt =>
            opt.setName('dias_mensajes')
                .setDescription('Días de mensajes a eliminar (0–7)')
                .setMinValue(0).setMaxValue(7).setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply();

        const target   = interaction.options.getMember('usuario');
        const reason   = interaction.options.getString('razon') ?? 'Sin razón especificada';
        const delDays  = interaction.options.getInteger('dias_mensajes') ?? 0;
        const executor = interaction.member;

        if (!target)
            return _err(interaction, 'No se encontró al usuario en el servidor.');
        if (target.id === executor.id)
            return _err(interaction, 'No puedes banearte a ti mismo.');
        if (!target.bannable)
            return _err(interaction, 'No tengo permisos para banear a este usuario.');
        if (target.roles.highest.position >= executor.roles.highest.position)
            return _err(interaction, 'No puedes banear a alguien con igual o mayor rango.');

        try {
            // DM antes de ejecutar
            try {
                await target.send({
                    embeds: [EmbedUtils.createErrorEmbed(
                        `Has sido baneado de ${interaction.guild.name}`,
                        `**Razón:** ${reason}`
                    )],
                });
            } catch (_) { /* DMs cerrados */ }

            await target.ban({ reason, deleteMessageDays: delDays });

            const moderationCase = await ModerationService.banUser({
                guildId: interaction.guildId,
                userId: target.id,
                executorId: executor.id,
                reason,
                channelId: interaction.channelId,
                deleteMessageDays: delDays,
            });

            await interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed('Usuario baneado', `${target.user} ha sido baneado.`)
                        .addFields(
                            { name: '👤 Usuario',    value: `${target.user.tag} (${target.id})`, inline: true },
                            { name: '🔨 Moderador', value: `${executor}`,                         inline: true },
                            { name: '📋 Caso',      value: `#${moderationCase.caseNumber}`,       inline: true },
                            { name: '📝 Razón',     value: reason,                                inline: false },
                            { name: '🗑️ Mensajes eliminados', value: `Últimos ${delDays} días`,   inline: true },
                        ),
                ],
            });

            Logger.command(executor.user.tag, 'ban', interaction.guild.name);
        } catch (err) {
            Logger.error(`[ban] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo ejecutar el ban.')],
            });
        }
    },
};

function _err(interaction, msg) {
    return interaction.editReply({ embeds: [EmbedUtils.createErrorEmbed('Acción inválida', msg)] });
}