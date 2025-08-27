const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');
const database = require('../../database/db');
const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Expulsa a un usuario del servidor')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuario a expulsar')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('razon')
                .setDescription('Razón de la expulsión')
                .setRequired(false)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),
    
    cooldown: 3,
    permissions: ['KickMembers'],
    
    async execute(interaction) {
        const targetUser = interaction.options.getUser('usuario');
        const reason = interaction.options.getString('razon') || 'No se especificó una razón';
        
        // Verificar que el comando se ejecute en un servidor
        if (!interaction.guild) {
            return await interaction.reply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'Este comando solo puede usarse en un servidor')],
                ephemeral: true
            });
        }

        const targetMember = interaction.guild.members.cache.get(targetUser.id);
        
        // Verificar que el usuario esté en el servidor
        if (!targetMember) {
            return await interaction.reply({
                embeds: [EmbedUtils.createErrorEmbed('Usuario no encontrado', 'El usuario no se encuentra en este servidor')],
                ephemeral: true
            });
        }

        // Verificar que no se pueda expulsar a sí mismo
        if (targetUser.id === interaction.user.id) {
            return await interaction.reply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No puedes expulsarte a ti mismo')],
                ephemeral: true
            });
        }

        // Verificar que no se pueda expulsar al bot
        if (targetUser.id === interaction.client.user.id) {
            return await interaction.reply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No puedo expulsarme a mí mismo')],
                ephemeral: true
            });
        }

        // Verificar permisos del bot
        if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.KickMembers)) {
            return await interaction.reply({
                embeds: [EmbedUtils.createErrorEmbed('Sin permisos', 'No tengo permisos para expulsar usuarios')],
                ephemeral: true
            });
        }

        // Verificar jerarquía de roles
        if (targetMember.roles.highest.position >= interaction.member.roles.highest.position && interaction.user.id !== interaction.guild.ownerId) {
            return await interaction.reply({
                embeds: [EmbedUtils.createErrorEmbed('Sin permisos', 'No puedes expulsar a un usuario con un rol igual o superior al tuyo')],
                ephemeral: true
            });
        }

        if (targetMember.roles.highest.position >= interaction.guild.members.me.roles.highest.position) {
            return await interaction.reply({
                embeds: [EmbedUtils.createErrorEmbed('Sin permisos', 'No puedo expulsar a un usuario con un rol igual o superior al mío')],
                ephemeral: true
            });
        }

        // Verificar si el usuario puede ser expulsado
        if (!targetMember.kickable) {
            return await interaction.reply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No puedo expulsar a este usuario')],
                ephemeral: true
            });
        }

        try {
            // Enviar mensaje directo al usuario antes de expulsarlo
            const dmEmbed = EmbedUtils.createWarningEmbed(
                `Has sido expulsado de ${interaction.guild.name}`,
                `**Razón:** ${reason}\n**Moderador:** ${interaction.user.tag}\n\nPuedes volver a unirte al servidor con una nueva invitación.`
            );

            try {
                await targetUser.send({ embeds: [dmEmbed] });
            } catch (dmError) {
                Logger.debug(`No se pudo enviar DM a ${targetUser.tag}: ${dmError.message}`);
            }

            // Expulsar al usuario
            await targetMember.kick(reason);

            // Registrar en la base de datos
            try {
                const moderationCase = await database.addModerationAction(
                    interaction.guild.id,
                    targetUser.id,
                    interaction.user.id,
                    'kick',
                    reason
                );

                Logger.success(`Usuario ${targetUser.tag} expulsado por ${interaction.user.tag} (Caso #${moderationCase.caseId})`);
            } catch (dbError) {
                Logger.error(`Error registrando kick en base de datos: ${dbError.message}`);
            }

            // Respuesta de confirmación
            const successEmbed = EmbedUtils.createSuccessEmbed(
                'Usuario expulsado',
                `**Usuario:** ${targetUser.tag} (${targetUser.id})\n**Razón:** ${reason}\n**Moderador:** ${interaction.user.tag}`
            );

            successEmbed.setThumbnail(targetUser.displayAvatarURL({ dynamic: true }));

            await interaction.reply({ embeds: [successEmbed] });

            // Enviar log al canal de moderación si está configurado
            try {
                const guildSettings = await database.getGuildSettings(interaction.guild.id);
                if (guildSettings && guildSettings.modlog_channel) {
                    const modlogChannel = interaction.guild.channels.cache.get(guildSettings.modlog_channel);
                    
                    if (modlogChannel) {
                        const logEmbed = EmbedUtils.createBasicEmbed(
                            '👢 Usuario Expulsado',
                            `**Usuario:** ${targetUser.tag} (${targetUser.id})\n**Moderador:** ${interaction.user.tag} (${interaction.user.id})\n**Razón:** ${reason}\n**Canal:** ${interaction.channel}\n**Fecha:** <t:${Math.floor(Date.now() / 1000)}:F>`,
                            '#ff9900'
                        );
                        
                        logEmbed.setThumbnail(targetUser.displayAvatarURL({ dynamic: true }));
                        logEmbed.setFooter({ text: `Caso ID: Próximamente` });

                        await modlogChannel.send({ embeds: [logEmbed] });
                    }
                }
            } catch (logError) {
                Logger.error(`Error enviando log de moderación: ${logError.message}`);
            }

        } catch (error) {
            Logger.error(`Error expulsando usuario: ${error.message}`);
            
            const errorEmbed = EmbedUtils.createErrorEmbed(
                'Error al expulsar',
                'Ocurrió un error al intentar expulsar al usuario. Verifica mis permisos y la jerarquía de roles.'
            );

            if (interaction.replied) {
                await interaction.followUp({ embeds: [errorEmbed], ephemeral: true });
            } else {
                await interaction.reply({ embeds: [errorEmbed], ephemeral: true });
            }
        }
    }
};