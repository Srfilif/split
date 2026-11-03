const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const ModerationService = require('../../services/ModerationService');
const EmbedUtils = require('../../utils/embeds');
const Logger = require('../../utils/logger');

const DURATION_OPTIONS = [
    { name: '1 hora',   value: 3600 },
    { name: '6 horas',  value: 21600 },
    { name: '12 horas', value: 43200 },
    { name: '1 día',    value: 86400 },
    { name: '3 días',   value: 259200 },
    { name: '1 semana', value: 604800 },
    { name: '2 semanas', value: 1209600 },
    { name: '1 mes',    value: 2592000 },
    { name: '3 meses',  value: 7776000 },
];

module.exports = {
    data: new SlashCommandBuilder()
        .setName('tempban')
        .setDescription('⏳ Banea a un usuario temporalmente (desbaneo automático)')
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
        .addUserOption(opt =>
            opt.setName('usuario').setDescription('Usuario a banear').setRequired(true))
        .addStringOption(opt =>
            opt.setName('duracion')
                .setDescription('Duración del ban')
                .setRequired(true)
                .addChoices(...DURATION_OPTIONS.map(d => ({ name: d.name, value: String(d.value) }))))
        .addStringOption(opt =>
            opt.setName('razon').setDescription('Razón del ban temporal').setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply();

        const target          = interaction.options.getMember('usuario');
        const durationSeconds = parseInt(interaction.options.getString('duracion'), 10);
        const reason          = interaction.options.getString('razon') ?? 'Sin razón especificada';
        const executor        = interaction.member;

        if (!target)
            return _err(interaction, 'No se encontró al usuario en el servidor.');
        if (target.id === executor.id)
            return _err(interaction, 'No puedes banearte a ti mismo.');
        if (target.id === interaction.client.user.id)
            return _err(interaction, 'No puedo banearme a mí mismo.');
        if (!target.bannable)
            return _err(interaction, 'No tengo permisos para banear a este usuario.');
        if (target.roles.highest.position >= executor.roles.highest.position)
            return _err(interaction, 'No puedes banear a alguien con igual o mayor rango.');

        const expiresAt = new Date(Date.now() + durationSeconds * 1000);

        try {
            try {
                await target.send({
                    embeds: [EmbedUtils.createErrorEmbed(
                        `Has sido baneado temporalmente de ${interaction.guild.name}`,
                        `**Razón:** ${reason}\n**Duración:** ${_formatDuration(durationSeconds)}\n**Expira:** <t:${Math.floor(expiresAt.getTime() / 1000)}:R>`
                    )],
                });
            } catch (_) { /* DMs cerrados */ }

            await target.ban({ reason: `[TempBan] ${reason}`, deleteMessageDays: 0 });

            const moderationCase = await ModerationService.tempbanUser({
                guildId: interaction.guildId,
                userId: target.id,
                executorId: executor.id,
                reason,
                channelId: interaction.channelId,
                durationSeconds,
                expiresAt,
            });

            await ModerationService.createTempBan({
                guildId: interaction.guildId,
                userId: target.id,
                moderatorId: executor.id,
                reason,
                expiresAt,
            });

            await interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed('Ban temporal aplicado', `${target.user.tag} ha sido baneado temporalmente.`)
                        .addFields(
                            { name: '👤 Usuario',   value: `${target.user.tag} (${target.id})`,        inline: true },
                            { name: '🔨 Moderador', value: `${executor}`,                               inline: true },
                            { name: '📋 Caso',      value: `#${moderationCase.caseNumber}`,             inline: true },
                            { name: '⏳ Duración',  value: _formatDuration(durationSeconds),            inline: true },
                            { name: '🕐 Expira',    value: `<t:${Math.floor(expiresAt.getTime() / 1000)}:R>`, inline: true },
                            { name: '📝 Razón',     value: reason,                                       inline: false },
                        ),
                ],
            });

            Logger.command(executor.user.tag, 'tempban', interaction.guild.name);
        } catch (err) {
            Logger.error(`[tempban] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo ejecutar el ban temporal.')],
            });
        }
    },
};

function _formatDuration(seconds) {
    if (seconds < 3600)  return `${Math.floor(seconds / 60)} minutos`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} horas`;
    if (seconds < 2592000) return `${Math.floor(seconds / 86400)} días`;
    return `${Math.floor(seconds / 2592000)} meses`;
}

function _err(interaction, msg) {
    return interaction.editReply({ embeds: [EmbedUtils.createErrorEmbed('Acción inválida', msg)] });
}
