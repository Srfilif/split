const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const ModerationService = require('../../services/ModerationService');
const EmbedUtils = require('../../utils/embeds');
const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('softban')
        .setDescription('💨 Banea y desbanea al instante para limpiar sus mensajes')
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
        .addUserOption(opt =>
            opt.setName('usuario').setDescription('Usuario a sancionar').setRequired(true))
        .addStringOption(opt =>
            opt.setName('razon').setDescription('Razón del softban').setRequired(false))
        .addIntegerOption(opt =>
            opt.setName('dias_mensajes')
                .setDescription('Días de mensajes a eliminar (1–7)')
                .setMinValue(1).setMaxValue(7).setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply();

        const target   = interaction.options.getMember('usuario');
        const reason   = interaction.options.getString('razon') ?? 'Sin razón especificada';
        const delDays  = interaction.options.getInteger('dias_mensajes') ?? 1;
        const executor = interaction.member;

        if (!target)
            return _err(interaction, 'No se encontró al usuario en el servidor.');
        if (target.id === executor.id)
            return _err(interaction, 'No puedes aplicarte un softban a ti mismo.');
        if (!target.bannable)
            return _err(interaction, 'No tengo permisos para banear a este usuario.');
        if (target.roles.highest.position >= executor.roles.highest.position)
            return _err(interaction, 'No puedes sancionar a alguien con igual o mayor rango.');

        try {
            await target.ban({ reason: `[Softban] ${reason}`, deleteMessageDays: delDays });

            const moderationCase = await ModerationService.softbanUser({
                guildId: interaction.guildId,
                userId: target.id,
                executorId: executor.id,
                reason,
                channelId: interaction.channelId,
            });

            // Desbaneo inmediato
            await interaction.guild.bans.remove(target.id, `[Softban] ${reason}`);

            await interaction.editReply({
                embeds: [
                    EmbedUtils.createWarningEmbed('Softban aplicado', `${target.user.tag} fue baneado y desbaneado al instante (mensajes limpiados).`)
                        .addFields(
                            { name: '👤 Usuario',   value: `${target.user.tag} (${target.id})`, inline: true },
                            { name: '🔨 Moderador', value: `${executor}`,                       inline: true },
                            { name: '📋 Caso',      value: `#${moderationCase.caseNumber}`,     inline: true },
                            { name: '🗑️ Días limpiados', value: `${delDays}`,                   inline: true },
                            { name: '📝 Razón',     value: reason,                               inline: false },
                        ),
                ],
            });

            Logger.command(executor.user.tag, 'softban', interaction.guild.name);
        } catch (err) {
            Logger.error(`[softban] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo ejecutar el softban.')],
            });
        }
    },
};

function _err(interaction, msg) {
    return interaction.editReply({ embeds: [EmbedUtils.createErrorEmbed('Acción inválida', msg)] });
}
