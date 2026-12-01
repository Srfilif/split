// iq.js
const { SlashCommandBuilder } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('iq')
        .setDescription('Da un IQ "random" a un usuario.')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('El usuario al que quieres medir el IQ.')
                .setRequired(false)
        ),
    category: 'Fun',
    cooldown: 5,
    async execute(interaction) {
        const targetUser = interaction.options.getUser('usuario') || interaction.user;
        const randomIQ = Math.floor(Math.random() * 200);
        const embed = EmbedUtils.createInfoEmbed(
            `🧠 Test de IQ`,
            `El IQ de **${targetUser.username}** es de **${randomIQ}**.`
        );
        await interaction.reply({ embeds: [embed] });
    }
};