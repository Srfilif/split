// events/guildMemberRemove.js
const loggerService = require('../services/loggerService');
const welcomeService = require('../services/welcomeService');
const Logger = require('../utils/logger');

module.exports = {
  name: 'guildMemberRemove',
    description: 'Maneja todas las interacciones (comandos slash, botones, etc.)',

  /**
   * @param {import('discord.js').GuildMember} member
   */
  async execute(member) {
    // Sistema de salidas (mensaje/embed configurable)
    try {
      await welcomeService.handleMemberLeave(member);
    } catch (error) {
      Logger.error(`[guildMemberRemove] Error en salidas: ${error.message}`);
    }

    try {
      await loggerService.dispatchLog(member.guild, 'MEMBER_LEAVE', {
        title: '👋 Miembro Abandonó',
        description: `El usuario **${member.user.tag}** salió del servidor.`,
        thumbnail: member.user.displayAvatarURL(),

        fields: [
          { name: '🆔 ID', value: `\`${member.id}\``, inline: true },
          {
            name: '📅 Se unió',
            value: member.joinedAt
              ? `<t:${Math.floor(member.joinedAt.getTime() / 1000)}:R>`
              : 'Desconocido',
            inline: true
          },
          {
            name: '🎂 Cuenta creada',
            value: `<t:${Math.floor(member.user.createdAt.getTime() / 1000)}:R>`,
            inline: true
          }
        ],

        timestamp: new Date()
      });

    } catch (error) {
      Logger.error(`[guildMemberRemove] Error en logs: ${error?.message ?? error}`);
    }
  }
};