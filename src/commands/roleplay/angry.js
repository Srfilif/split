const { SlashCommandBuilder } = require('discord.js');
const axios = require('axios');
const EmbedUtils = require('../../utils/embeds');
const Logger = require('../../utils/logger');


module.exports = {
    data: new SlashCommandBuilder()
        .setName('angry')
        .setDescription('Muestra que estás enojado con un GIF.')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuario con el que estás enojado.')
                .setRequired(false)
        ),

    category: 'Acciones',
    cooldown: 5,
    permissions: [],

    async execute(interaction) {
        try {
            const targetUser = interaction.options.getUser('usuario');
            const user = interaction.user;

            const response = await axios.get('https://nekos.best/api/v2/angry');
            const { url, anime_name } = response.data.results[0];

            let description;
            if (targetUser) {
                description = `😡 **${user.username}** se enojó con **${targetUser.username}**`;
            } else {
                description = `😡 **${user.username}** está enojado 😢`;
            }

            const embed = EmbedUtils.createInfoEmbed(
                '¡Alguien está enojado! 😡',
                description
            )
                .setImage(url)
                .setFooter({ text: `Anime: ${anime_name}`, iconURL: interaction.user.displayAvatarURL() });

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            Logger.error(error);
            await interaction.reply({ content: '❌ Ocurrió un error al obtener la imagen.', flags: 64 });
        }
    },
};
