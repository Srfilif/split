const { SlashCommandBuilder } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('avatar')
        .setDescription('Muestra el avatar de un usuario en grande.')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('El usuario del que quieres ver el avatar.')
                .setRequired(false)
        ),

    category: 'Info',
    cooldown: 3,

    async execute(interaction) {
        const user = interaction.options.getUser('usuario') || interaction.user;
        
        const avatarURL = user.displayAvatarURL({ dynamic: true, size: 1024 });
        
        const embed = EmbedUtils.createInfoEmbed(
            `Avatar de ${user.username}`,
            `[Haga clic aquí para abrir el enlace](${avatarURL})`
        );
        
        embed.setImage(avatarURL);

        await interaction.reply({ embeds: [embed] });
    }
};