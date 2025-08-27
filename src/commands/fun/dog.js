// dog.js
const { SlashCommandBuilder } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');
const axios = require('axios');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('dog')
        .setDescription('Muestra una foto random de perros 🐶.'),
    category: 'Fun',
    cooldown: 5,
    async execute(interaction) {
        try {
            const response = await axios.get('https://api.thedogapi.com/v1/images/search');
            const imageUrl = response.data[0].url;
            const embed = EmbedUtils.createInfoEmbed(
                '🐶 ¡Guau!',
                'Aquí tienes un adorable perrito.'
            );
            embed.setImage(imageUrl);
            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            const errorEmbed = EmbedUtils.createErrorEmbed(
                'Error al obtener el perro',
                'No pude obtener una imagen de perro en este momento. Inténtalo de nuevo más tarde.'
            );
            await interaction.reply({ embeds: [errorEmbed], ephemeral: true });
        }
    }
};