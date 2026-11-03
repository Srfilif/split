const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const ModerationService = require('../../services/ModerationService');

const EmbedUtils = require('../../utils/embeds');

const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('👢 Expulsa a un usuario del servidor')
        .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
        .addUserOption(opt =>
            opt.setName('usuario').setDescription('Usuario a expulsar').setRequired(true))
        .addStringOption(opt =>
            opt.setName('razon').setDescription('Razón de la expulsión').setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply();

        const target   = interaction.options.getMember('usuario');
        const reason   = interaction.options.getString('razon') ?? 'Sin razón especificada';
        const executor = interaction.member;

        if (!target)
            return _err(interaction, 'No se encontró al usuario en el servidor.');
        if (target.id === executor.id)
            return _err(interaction, 'No puedes expulsarte a ti mismo.');
        if (!target.kickable)
            return _err(interaction, 'No tengo permisos para expulsar a este usuario.');
        if (target.roles.highest.position >= executor.roles.highest.position)
            return _err(interaction, 'No puedes expulsar a alguien con igual o mayor rango.');

        try {
            try {
                await target.send({
                    embeds: [EmbedUtils.createWarningEmbed(
                        `Has sido expulsado de ${interaction.guild.name}`,
                        `**Razón:** ${reason}`
                    )],
                });
            } catch (_) { /* DMs cerrados */ }

            await target.kick(reason);

            const moderationCase = await ModerationService.kickUser({
                guildId: interaction.guildId,
                userId: target.id,
                executorId: executor.id,
                reason,
                channelId: interaction.channelId,
            });

            await interaction.editReply({
                embeds: [
                    EmbedUtils.createWarningEmbed('Usuario expulsado', `${target.user.tag} ha sido expulsado.`)
                        .addFields(
                            { name: '👤 Usuario',    value: `${target.user.tag} (${target.id})`, inline: true },
                            { name: '🔨 Moderador', value: `${executor}`,                         inline: true },
                            { name: '📋 Caso',      value: `#${moderationCase.caseNumber}`,       inline: true },
                            { name: '📝 Razón',     value: reason,                                inline: false },
                        ),
                ],
            });

            Logger.command(executor.user.tag, 'kick', interaction.guild.name);
        } catch (err) {
            Logger.error(`[kick] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo ejecutar la expulsión.')],
            });
        }
    },
};

function _err(interaction, msg) {
    return interaction.editReply({ embeds: [EmbedUtils.createErrorEmbed('Acción inválida', msg)] });
}