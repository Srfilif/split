import { SlashCommandBuilder } from 'discord.js';
import type { GuildMember } from 'discord.js';
import EmbedUtils from '../../utils/embeds.js';
import db from '../../database/index.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('userinfo')
        .setDescription('Muestra información detallada de un usuario')
        .addUserOption((option) =>
            option.setName('usuario').setDescription('El usuario del cual obtener información').setRequired(false),
        ),

    cooldown: 3,

    async execute(interaction) {
        const targetUser = interaction.options.getUser('usuario') || interaction.user;
        const targetMember = interaction.guild ? interaction.guild.members.cache.get(targetUser.id) : null;

        // Crear embed básico con información del usuario
        const userEmbed = EmbedUtils.createUserInfoEmbed(targetUser, targetMember);

        // Obtener estadísticas del usuario desde la base de datos (modelo UserStats)
        try {
            if (db.connected) {
                const userStats = await db.getPrisma().userStats.findUnique({
                    where: { userId: targetUser.id },
                });

                if (userStats) {
                    userEmbed.addFields({
                        name: '📈 Estadísticas del Bot',
                        value: `**Comandos ejecutados:** ${userStats.commandsUsed}\n${
                            userStats.lastCommandAt
                                ? `**Último comando:** <t:${Math.floor(new Date(userStats.lastCommandAt).getTime() / 1000)}:R>`
                                : ''
                        }`,
                        inline: false,
                    });
                }
            }
        } catch (error) {
            // No mostrar error al usuario, solo registrar
            Logger.error(`Error obteniendo estadísticas: ${error.message}`);
        }

        // Información adicional si es en un servidor
        if (targetMember && interaction.guild) {
            // Calcular boost info si es booster
            if (targetMember.premiumSince) {
                userEmbed.addFields({
                    name: '💎 Nitro Boost',
                    value: `Boosteando desde: <t:${Math.floor(targetMember.premiumSinceTimestamp / 1000)}:F>`,
                    inline: false,
                });
            }

            // Información de permisos clave
            const keyPermissions: string[] = [];
            if (targetMember.permissions.has('Administrator')) keyPermissions.push('Administrador');
            if (targetMember.permissions.has('ManageGuild')) keyPermissions.push('Gestionar Servidor');
            if (targetMember.permissions.has('ManageMessages')) keyPermissions.push('Gestionar Mensajes');
            if (targetMember.permissions.has('ManageRoles')) keyPermissions.push('Gestionar Roles');
            if (targetMember.permissions.has('BanMembers')) keyPermissions.push('Banear Miembros');
            if (targetMember.permissions.has('KickMembers')) keyPermissions.push('Expulsar Miembros');

            if (keyPermissions.length > 0) {
                userEmbed.addFields({
                    name: '🔑 Permisos Clave',
                    value: keyPermissions.join(', '),
                    inline: false,
                });
            }

            // Información de actividad/estado
            if (targetMember.presence) {
                const status = {
                    online: '🟢 En línea',
                    idle: '🟡 Ausente',
                    dnd: '🔴 No molestar',
                    offline: '⚫ Desconectado',
                };

                userEmbed.addFields({
                    name: '📱 Estado',
                    value: status[targetMember.presence.status] || '❓ Desconocido',
                    inline: true,
                });

                // Actividades
                if (targetMember.presence.activities && targetMember.presence.activities.length > 0) {
                    const activity = targetMember.presence.activities[0];
                    let activityText = activity.name;

                    if (activity.details) activityText += `\n${activity.details}`;
                    if (activity.state) activityText += `\n${activity.state}`;

                    userEmbed.addFields({
                        name: '🎮 Actividad',
                        value: activityText.substring(0, 1024), // Discord limit
                        inline: true,
                    });
                }
            }

            // Posición en la lista de miembros
            const members = Array.from<GuildMember>(interaction.guild.members.cache.values()).sort(
                (a, b) => (a.joinedTimestamp ?? 0) - (b.joinedTimestamp ?? 0),
            );
            const memberPosition = members.findIndex((member) => member.id === targetUser.id) + 1;

            userEmbed.addFields({
                name: '📊 Información del Servidor',
                value:
                    `**Posición de unión:** #${memberPosition} de ${members.length}\n` +
                    `**Roles (${targetMember.roles.cache.size - 1}):** ${targetMember.roles.cache
                        .filter((role) => role.name !== '@everyone')
                        .sort((a, b) => b.position - a.position)
                        .map((role) => role.toString())
                        .slice(0, 10)
                        .join(', ')}${targetMember.roles.cache.size > 11 ? '...' : ''}`,
                inline: false,
            });
        }

        // Información de badges/flags del usuario
        if (targetUser.flags) {
            const flags = targetUser.flags.toArray();
            const flagEmojis = {
                Staff: '👑',
                Partner: '🤝',
                Hypesquad: '💥',
                BugHunterLevel1: '🐛',
                BugHunterLevel2: '🐞',
                HypesquadOnlineHouse1: '⚖️', // Bravery
                HypesquadOnlineHouse2: '🔮', // Brilliance
                HypesquadOnlineHouse3: '⚖️', // Balance
                PremiumEarlySupporter: '⭐',
                VerifiedDeveloper: '🔧',
                CertifiedModerator: '🛡️',
                BotHTTPInteractions: '🤖',
            };

            if (flags.length > 0) {
                const flagsList = flags.map((flag) => `${flagEmojis[flag] || '🏷️'} ${flag}`).join('\n');
                userEmbed.addFields({
                    name: '🏆 Badges',
                    value: flagsList,
                    inline: true,
                });
            }
        }

        await interaction.reply({ embeds: [userEmbed] });
    },
};
