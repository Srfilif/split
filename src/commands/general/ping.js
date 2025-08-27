const { SlashCommandBuilder } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ping')
        .setDescription('Muestra la latencia del bot y de la API de Discord'),
    
    cooldown: 3, // 3 segundos de cooldown
    
    async execute(interaction) {
        // Obtener timestamp inicial
        const sent = await interaction.reply({
            embeds: [EmbedUtils.createInfoEmbed('🏓 Pong!', 'Calculando latencia...')],
            fetchReply: true
        });

        // Calcular latencias
        const botLatency = sent.createdTimestamp - interaction.createdTimestamp;
        const apiLatency = Math.round(interaction.client.ws.ping);

        // Determinar el color según la latencia
        let color = '#00ff00'; // Verde
        if (apiLatency > 200) color = '#ffff00'; // Amarillo
        if (apiLatency > 500) color = '#ff0000'; // Rojo

        // Determinar emoji según la latencia
        let emoji = '🟢'; // Verde
        if (apiLatency > 200) emoji = '🟡'; // Amarillo
        if (apiLatency > 500) emoji = '🔴'; // Rojo

        // Crear embed con las latencias
        const pingEmbed = EmbedUtils.createBasicEmbed(
            `${emoji} Pong!`,
            `**🤖 Latencia del Bot:** ${botLatency}ms\n` +
            `**📡 Latencia de la API:** ${apiLatency}ms\n` +
            `**⏱️ Tiempo de respuesta:** ${Date.now() - interaction.createdTimestamp}ms`,
            color
        );

        // Agregar información adicional
        pingEmbed.addFields(
            {
                name: '📊 Estado de la conexión',
                value: apiLatency < 200 ? 'Excelente' : apiLatency < 500 ? 'Bueno' : 'Lento',
                inline: true
            },
            {
                name: '🌐 Región',
                value: interaction.guild ? interaction.guild.preferredLocale || 'Desconocida' : 'DM',
                inline: true
            }
        );

        // Editar la respuesta con la información completa
        await interaction.editReply({
            embeds: [pingEmbed]
        });
    }
};