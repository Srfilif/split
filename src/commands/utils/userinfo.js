const { SlashCommandBuilder } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('userinfo')
        .setDescription('Muestra información de un usuario.')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('El usuario del que quieres ver la información.')
                .setRequired(false)
        ),
    
    category: 'Info',
    cooldown: 5,

    async execute(interaction) {
        const user = interaction.options.getUser('usuario') || interaction.user;
        const member = interaction.guild.members.cache.get(user.id);
        
        const embed = EmbedUtils.createInfoEmbed(
            `Información de: ${user.username}`,
            `Aquí tienes los detalles de **${user.username}**.`
        );
        
        embed.setThumbnail(user.displayAvatarURL({ dynamic: true }));
        
        embed.addFields(
            { name: '🆔 ID', value: `\`${user.id}\``, inline: true },
            { name: '🗓️ Se unió a Discord', value: `<t:${Math.floor(user.createdTimestamp / 1000)}:f>`, inline: true }
        );

        if (member) {
            embed.addFields(
                { name: '🗓️ Se unió al servidor', value: `<t:${Math.floor(member.joinedTimestamp / 1000)}:f>`, inline: true },
                { name: '🎭 Roles', value: `${member.roles.cache.size - 1}`, inline: true }
            );
        }

        await interaction.reply({ embeds: [embed] });
    }
};