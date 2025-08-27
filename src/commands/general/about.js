const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('about')
        .setDescription('Muestra información sobre el bot.'),
    
    category: 'Info',
    cooldown: 5,
    
    async execute(interaction) {
        const { client } = interaction;
        const uptimeInSeconds = process.uptime();
        const days = Math.floor(uptimeInSeconds / (60 * 60 * 24));
        const hours = Math.floor((uptimeInSeconds % (60 * 60 * 24)) / (60 * 60));
        const minutes = Math.floor((uptimeInSeconds % (60 * 60)) / 60);
        const seconds = Math.floor(uptimeInSeconds % 60);

        const embed = EmbedUtils.createInfoEmbed(
            `Acerca de ${client.user.username}`,
            'Un bot multifuncional para tu servidor de Discord.'
        );

        embed.addFields(
            { name: '🌐 Creador', value: `\`Tu Nombre de Usuario\``, inline: true },
            { name: '🔧 Versión', value: `\`1.0.0\``, inline: true },
            { name: '⏰ Uptime', value: `\`${days}d ${hours}h ${minutes}m ${seconds}s\``, inline: true },
            { name: '👨‍👩‍👧‍👦 Servidores', value: `\`${client.guilds.cache.size}\``, inline: true },
            { name: '👥 Usuarios', value: `\`${client.users.cache.size}\``, inline: true },
            { name: '⚙️ Ping', value: `\`${client.ws.ping}ms\``, inline: true }
        );

        await interaction.reply({ embeds: [embed] });
    }
};