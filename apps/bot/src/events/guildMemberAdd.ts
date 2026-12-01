import Logger from '../utils/logger.js';

/**
 * Evento: guildMemberAdd
 * @description Ejecuta la lógica de bienvenida cuando un usuario se une al servidor
 * @param {import('discord.js').GuildMember} member - Miembro que se unió
 */
export default {
    name: 'guildMemberAdd',
    description: 'Nuevo miembro en el servidor',

    /**
     * Ejecuta el handler del evento
     * @param {import('discord.js').GuildMember} member
     * @returns {Promise<void>}
     */
    async execute(member) {
        // Ignorar bots para evitar bucles o spam
        if (member.user.bot) {
            Logger.debug(`Bot ignorado: ${member.user.tag}`);
            return;
        }

        try {
            Logger.info(
                `👋 Nuevo miembro: ${member.user.tag} (${member.id}) en ${member.guild.name} (${member.guild.id})`,
            );

            // Delegar lógica de negocio al servicio
            await member.client.services.welcome.handleMemberJoin(member);
        } catch (error) {
            Logger.error(`❌ Error en guildMemberAdd [${member.guild.id}]: ${error.message}`, {
                stack: error.stack,
                memberId: member.id,
                guildId: member.guild.id,
            });
            // No re-lanzamos el error para no crashear el bot, pero podríamos notificar un canal de logs
        }
    },
};
