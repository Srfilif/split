const Logger = require('../utils/logger');
const EmbedUtils = require('../utils/embeds');
const config = require('../config/config.json');
const database = require('../database/db');

module.exports = {
    name: 'guildMemberAdd',
    description: 'Evento que se ejecuta cuando un nuevo miembro se une al servidor',
    
    async execute(member) {
        try {
            Logger.info(`Nuevo miembro: ${member.user.tag} se unió a ${member.guild.name}`);

            // Obtener configuración del servidor desde la base de datos
            let guildSettings = null;
            try {
                guildSettings = await database.getGuildSettings(member.guild.id);
            } catch (dbError) {
                Logger.warn(`Error obteniendo configuración del servidor: ${dbError.message}`);
            }

            // Determinar el canal de bienvenida
            let welcomeChannel = null;
            
            if (guildSettings && guildSettings.welcome_channel) {
                // Usar canal configurado en base de datos
                welcomeChannel = member.guild.channels.cache.get(guildSettings.welcome_channel);
            } else {
                // Buscar canal por nombre desde config.json
                welcomeChannel = member.guild.channels.cache.find(channel => 
                    channel.name === config.welcomeChannelName && 
                    channel.type === 0 // TEXT channel
                );
            }

            if (!welcomeChannel) {
                Logger.warn(`Canal de bienvenida no encontrado en ${member.guild.name}`);
                return;
            }

            // Verificar permisos del bot
            if (!welcomeChannel.permissionsFor(member.guild.members.me).has(['SendMessages', 'EmbedLinks'])) {
                Logger.warn(`Sin permisos para enviar mensajes en ${welcomeChannel.name} (${member.guild.name})`);
                return;
            }

            // Crear embed de bienvenida
            const welcomeEmbed = EmbedUtils.createWelcomeEmbed(member);

            // Enviar mensaje de bienvenida
            await welcomeChannel.send({
                content: `¡Bienvenido/a ${member}! 👋`,
                embeds: [welcomeEmbed]
            });

            Logger.success(`Mensaje de bienvenida enviado para ${member.user.tag} en ${member.guild.name}`);

            // Opcional: Asignar rol de bienvenida
            try {
                const welcomeRole = member.guild.roles.cache.find(role => 
                    role.name.toLowerCase() === 'miembro' || 
                    role.name.toLowerCase() === 'member'
                );

                if (welcomeRole && member.guild.members.me.permissions.has('ManageRoles')) {
                    await member.roles.add(welcomeRole, 'Rol de bienvenida automático');
                    Logger.info(`Rol ${welcomeRole.name} asignado a ${member.user.tag}`);
                }
            } catch (roleError) {
                Logger.warn(`Error asignando rol de bienvenida: ${roleError.message}`);
            }

            // Opcional: Enviar mensaje directo al usuario
            try {
                const dmEmbed = EmbedUtils.createInfoEmbed(
                    `¡Bienvenido/a a ${member.guild.name}!`,
                    `¡Hola ${member.user.username}!\n\n` +
                    `Gracias por unirte a **${member.guild.name}**. Aquí tienes algunos consejos para empezar:\n\n` +
                    `• Lee las reglas del servidor\n` +
                    `• Preséntate en el canal correspondiente\n` +
                    `• Usa \`/help\` para ver los comandos disponibles\n` +
                    `• ¡Diviértete y respeta a los demás miembros!`
                );

                await member.send({ embeds: [dmEmbed] });
                Logger.debug(`Mensaje directo de bienvenida enviado a ${member.user.tag}`);
            } catch (dmError) {
                // Es normal que algunos usuarios tengan los DMs cerrados
                Logger.debug(`No se pudo enviar DM a ${member.user.tag}: ${dmError.message}`);
            }

        } catch (error) {
            Logger.error(`Error en guildMemberAdd para ${member.user.tag}: ${error.message}`);
            Logger.error(error.stack);
        }
    }
};