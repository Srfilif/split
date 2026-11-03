const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');
const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('lock')
        .setDescription('🔒 Bloquea este canal (@everyone no puede enviar mensajes)')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
        .addStringOption(opt =>
            opt.setName('razon').setDescription('Razón del bloqueo').setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply();

        const reason = interaction.options.getString('razon') ?? 'Sin razón especificada';
        const channel = interaction.channel;
        const everyone = interaction.guild.roles.everyone;

        try {
            const perms = channel.permissionsFor(everyone);
            if (perms.has('SendMessages') === false)
                return _err(interaction, 'Este canal ya está bloqueado.');

            await channel.permissionOverwrites.edit(everyone, {
                SendMessages: false,
                SendMessagesInThreads: false,
                CreatePublicThreads: false,
                CreatePrivateThreads: false,
            }, { reason: `[Lock] ${reason} — por ${interaction.user.tag}` });

            await interaction.editReply({
                embeds: [
                    EmbedUtils.createWarningEmbed('Canal bloqueado', `🔒 ${channel} ha sido bloqueado.`)
                        .addFields(
                            { name: '🔨 Moderador', value: `${interaction.member}`, inline: true },
                            { name: '📝 Razón',     value: reason,                  inline: false },
                        ),
                ],
            });

            Logger.command(interaction.user.tag, 'lock', interaction.guild.name);
        } catch (err) {
            Logger.error(`[lock] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo bloquear el canal.')],
            });
        }
    },
};

function _err(interaction, msg) {
    return interaction.editReply({ embeds: [EmbedUtils.createErrorEmbed('Acción inválida', msg)] });
}
