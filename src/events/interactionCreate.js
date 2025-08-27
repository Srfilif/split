const Logger = require('../utils/logger');
const EmbedUtils = require('../utils/embeds');
const database = require('../database/db');

module.exports = {
    name: 'interactionCreate',
    description: 'Maneja todas las interacciones (comandos slash, botones, etc.)',
    
    async execute(interaction) {
        // Solo procesar comandos slash por ahora
        if (!interaction.isChatInputCommand()) return;

        const command = interaction.client.commands.get(interaction.commandName);

        if (!command) {
            Logger.warn(`Comando no encontrado: ${interaction.commandName}`);
            return await interaction.reply({
                embeds: [EmbedUtils.createErrorEmbed('Comando no encontrado', 'Este comando no existe o no está disponible.')],
                ephemeral: true
            });
        }

        // Verificar cooldown
        const userId = interaction.user.id;
        const commandName = interaction.commandName;
        const cooldownDuration = command.cooldown || 3;

        if (interaction.client.hasCooldown(userId, commandName)) {
            const remainingTime = interaction.client.getRemainingCooldown(userId, commandName);
            
            return await interaction.reply({
                embeds: [EmbedUtils.createWarningEmbed(
                    'Cooldown activo', 
                    `Debes esperar ${remainingTime} segundo(s) antes de usar este comando nuevamente.`
                )],
                ephemeral: true
            });
        }

        try {
            // Log del comando
            const guildName = interaction.guild ? interaction.guild.name : 'DM';
            Logger.command(interaction.user.tag, commandName, guildName);

            // Ejecutar comando
            await command.execute(interaction);

            // Establecer cooldown
            interaction.client.setCooldown(userId, commandName, cooldownDuration);

            // Incrementar estadísticas
            interaction.client.incrementCommandCount();
            
            // Actualizar estadísticas en base de datos
            try {
                await database.incrementUserCommands(
                    userId,
                    interaction.user.tag,
                    commandName,
                    interaction.guild ? interaction.guild.id : null
                );
            } catch (dbError) {
                Logger.error(`Error actualizando estadísticas: ${dbError.message}`);
            }

        } catch (error) {
            Logger.error(`Error ejecutando comando ${commandName}: ${error.message}`);
            Logger.error(error.stack);

            const errorEmbed = EmbedUtils.createErrorEmbed(
                'Error interno',
                'Ocurrió un error al ejecutar este comando. El equipo de desarrollo ha sido notificado.'
            );

            // Responder o editar según el estado de la interacción
            try {
                if (interaction.replied || interaction.deferred) {
                    await interaction.followUp({
                        embeds: [errorEmbed],
                        ephemeral: true
                    });
                } else {
                    await interaction.reply({
                        embeds: [errorEmbed],
                        ephemeral: true
                    });
                }
            } catch (replyError) {
                Logger.error(`Error enviando mensaje de error: ${replyError.message}`);
            }
        }
    }
};