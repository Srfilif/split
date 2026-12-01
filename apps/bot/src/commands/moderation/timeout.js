const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const ModerationService = require('../../services/ModerationService');
const EmbedUtils = require('../../utils/embeds');

const Logger = require('../../utils/logger');

// Opciones de duración predefinidas (en segundos)
const DURATION_OPTIONS = [
    { name: '60 segundos',  value: 60 },
    { name: '5 minutos',    value: 300 },
    { name: '10 minutos',   value: 600 },
    { name: '30 minutos',   value: 1800 },
    { name: '1 hora',       value: 3600 },
    { name: '6 horas',      value: 21600 },
    { name: '12 horas',     value: 43200 },
    { name: '1 día',        value: 86400 },
    { name: '3 días',       value: 259200 },
    { name: '1 semana',     value: 604800 },
];

module.exports = {
    data: new SlashCommandBuilder()
        .setName('timeout')
        .setDescription('⏱️ Aplica un timeout (silencio temporal) a un usuario')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption(opt =>
            opt.setName('usuario').setDescription('Usuario a silenciar').setRequired(true))
        .addStringOption(opt =>
            opt.setName('duracion')
                .setDescription('Duración del timeout')
                .setRequired(true)
                .addChoices(...DURATION_OPTIONS.map(d => ({ name: d.name, value: String(d.value) }))))
        .addStringOption(opt =>
            opt.setName('razon').setDescription('Razón del timeout').setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply();

        const target          = interaction.options.getMember('usuario');
        const durationSeconds = parseInt(interaction.options.getString('duracion'), 10);
        const reason          = interaction.options.getString('razon') ?? 'Sin razón especificada';
        const executor        = interaction.member;

        if (!target)
            return _err(interaction, 'No se encontró al usuario en el servidor.');
        if (target.id === executor.id)
            return _err(interaction, 'No puedes aplicarte un timeout a ti mismo.');
        if (!target.moderatable)
            return _err(interaction, 'No tengo permisos para aplicar timeout a este usuario.');
        if (target.roles.highest.position >= executor.roles.highest.position)
            return _err(interaction, 'No puedes silenciar a alguien con igual o mayor rango.');

        try {
            await target.timeout(durationSeconds * 1000, reason);

            const moderationCase = await ModerationService.timeoutUser({
                guildId: interaction.guildId,
                userId: target.id,
                executorId: executor.id,
                reason,
                channelId: interaction.channelId,
                durationSeconds,
            });

            const until = Math.floor(Date.now() / 1000) + durationSeconds;

            await interaction.editReply({
                embeds: [
                    EmbedUtils.createWarningEmbed('Timeout aplicado', `${target} ha sido silenciado temporalmente.`)
                        .addFields(
                            { name: '👤 Usuario',    value: `${target.user.tag} (${target.id})`,    inline: true },
                            { name: '🔨 Moderador', value: `${executor}`,                             inline: true },
                            { name: '📋 Caso',      value: `#${moderationCase.caseNumber}`,           inline: true },
                            { name: '⏱️ Duración',  value: _formatDuration(durationSeconds),          inline: true },
                            { name: '🕐 Expira',    value: `<t:${until}:R>`,                          inline: true },
                            { name: '📝 Razón',     value: reason,                                    inline: false },
                        ),
                ],
            });

            try {
                await target.send({
                    embeds: [EmbedUtils.createWarningEmbed(
                        `Timeout aplicado en ${interaction.guild.name}`,
                        `**Razón:** ${reason}\n**Duración:** ${_formatDuration(durationSeconds)}\n**Expira:** <t:${until}:R>`
                    )],
                });
            } catch (_) { /* DMs cerrados */ }

            Logger.command(executor.user.tag, 'timeout', interaction.guild.name);
        } catch (err) {
            Logger.error(`[timeout] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo aplicar el timeout.')],
            });
        }
    },
};

function _formatDuration(seconds) {
    if (seconds < 60)     return `${seconds} segundos`;
    if (seconds < 3600)   return `${Math.floor(seconds / 60)} minutos`;
    if (seconds < 86400)  return `${Math.floor(seconds / 3600)} horas`;
    return `${Math.floor(seconds / 86400)} días`;
}

function _err(interaction, msg) {
    return interaction.editReply({ embeds: [EmbedUtils.createErrorEmbed('Acción inválida', msg)] });
}