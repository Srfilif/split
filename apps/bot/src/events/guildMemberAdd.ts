import antiRaidService from '../services/antiRaidService.js';
import inviteService from '../services/inviteService.js';
import verificationService from '../services/verificationService.js';
import autoRolesService from '../services/autoRolesService.js';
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
        // Autoroles: se aplican también a bots (con reglas propias), antes de ignorarlos.
        try {
            await autoRolesService.handleJoin(member);
        } catch (error) {
            Logger.error(`[guildMemberAdd] Error en autoroles: ${error.message}`);
        }

        // Ignorar bots para evitar bucles o spam
        if (member.user.bot) {
            Logger.debug(`Bot ignorado: ${member.user.tag}`);
            return;
        }

        // Quién invitó: se detecta primero porque compara contra el estado previo de las invitaciones.
        let inviter: Awaited<ReturnType<typeof inviteService.resolveJoin>> = null;
        try {
            inviter = await inviteService.resolveJoin(member);
        } catch (error) {
            Logger.error(`[guildMemberAdd] Error en invitaciones: ${error.message}`);
        }

        // Antiraid primero: si el miembro fue sancionado, no se le da la bienvenida.
        try {
            if (await antiRaidService.handleJoin(member)) return;
        } catch (error) {
            Logger.error(`[guildMemberAdd] Error en antiraid: ${error.message}`);
        }

        try {
            await verificationService.handleJoin(member);
        } catch (error) {
            Logger.error(`[guildMemberAdd] Error en verificación: ${error.message}`);
        }

        try {
            Logger.info(
                `👋 Nuevo miembro: ${member.user.tag} (${member.id}) en ${member.guild.name} (${member.guild.id})`,
            );

            // Delegar lógica de negocio al servicio
            await member.client.services.welcome.handleMemberJoin(member, inviter);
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
