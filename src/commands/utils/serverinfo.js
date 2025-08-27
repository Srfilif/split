const { SlashCommandBuilder } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('serverinfo')
        .setDescription('Muestra información detallada del servidor.'),
    
    category: 'Info',
    cooldown: 10,
    permissions: [],

    async execute(interaction) {
        const { guild } = interaction;
        await guild.members.fetch();
        const owner = await guild.fetchOwner();
        
        const embed = EmbedUtils.createInfoEmbed(
            `Información del Servidor: ${guild.name}`,
            `Aquí tienes los detalles del servidor **${guild.name}**.`
        );

        embed.setThumbnail(guild.iconURL({ dynamic: true }));

        embed.addFields(
            { name: '🆔 ID del Servidor', value: `\`${guild.id}\``, inline: true },
            { name: '👑 Propietario', value: `\`${owner.user.username}\``, inline: true },
            { name: '📆 Creación', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:f>`, inline: true },
            { name: '👥 Miembros', value: `\`${guild.memberCount}\``, inline: true },
            { name: '💬 Canales', value: `\`${guild.channels.cache.size}\``, inline: true },
            { name: '🎭 Roles', value: `\`${guild.roles.cache.size}\``, inline: true }
        );

        await interaction.reply({ embeds: [embed] });
    }
};