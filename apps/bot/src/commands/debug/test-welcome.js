const { SlashCommandBuilder,MessageFlags  } = require('discord.js');
const welcomeService = require('../../services/welcomeService');
const Logger = require('../../utils/logger');

// 🔑 Carga los IDs de owners desde .env
const OWNER_IDS = (process.env.OWNER_IDS || '').split(',').map(id => id.trim()).filter(Boolean);

module.exports = {
      data: new SlashCommandBuilder()
        .setName('test-welcome')
        .setDescription('🧪 Simula un mensaje de bienvenida con la config actual (Solo Owners)')
        .setDefaultMemberPermissions(0), // Oculto para todos por defecto

    /**
     * @param {import('discord.js').ChatInputCommandInteraction} interaction
     */
    async execute(interaction) {
        // 🔒 Verificación estricta de owner
        if (!OWNER_IDS.includes(interaction.user.id)) {
            return interaction.reply({
                content: '🔒 Acceso denegado. Este comando es exclusivo para desarrolladores del bot.',
                  flags: MessageFlags.Ephemeral

            });
            
        }

        try {
            await welcomeService.testWelcome(interaction);
        } catch (error) {
            Logger.error(`[test-welcome] Error crítico: ${error.message}`, {
                guildId: interaction.guildId,
                userId: interaction.user.id,
                stack: error.stack
            });

            const replyContent = '❌ Ocurrió un error inesperado. Revisa los logs del bot.';
            
            if (!interaction.replied && !interaction.deferred) {
                await interaction.reply({ content: replyContent, flags: MessageFlags.Ephemeral });
            } else if (interaction.deferred) {
                await interaction.editReply({ content: replyContent });
            }
        }
    }
};