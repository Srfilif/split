const { SlashCommandBuilder } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('uptime')
        .setDescription('Muestra el tiempo que el bot ha estado activo.'),
    
    category: 'Info',
    cooldown: 3,

    async execute(interaction) {
        const uptimeInSeconds = process.uptime();
        const days = Math.floor(uptimeInSeconds / (60 * 60 * 24));
        const hours = Math.floor((uptimeInSeconds % (60 * 60 * 24)) / (60 * 60));
        const minutes = Math.floor((uptimeInSeconds % (60 * 60)) / 60);
        const seconds = Math.floor(uptimeInSeconds % 60);

        const uptimeString = `${days} días, ${hours} horas, ${minutes} minutos y ${seconds} segundos`;
        
        const embed = EmbedUtils.createInfoEmbed(
            '⏰ Uptime del Bot',
            `Llevo activo por **${uptimeString}**.`
        );

        await interaction.reply({ embeds: [embed] });
    }
};