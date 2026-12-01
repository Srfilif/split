const { SlashCommandBuilder } = require('discord.js');
const axios = require('axios');
const EmbedUtils = require('../../utils/embeds');
const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName("bonk")
        .setDescription("Manda a alguien al horny jail con un bonk.")
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('El usuario objetivo.')
                .setRequired(false)
        ),

    category: 'Acciones',
    cooldown: 5,
    permissions: [],

    async execute(interaction) {
        try {
            const response = await axios.get('https://nekos.best/api/v2/bonk');
            const { url, anime_name, artist_href } = response.data.results[0];
            const sender = `<@${interaction.user.id}>`;
            const target = interaction.options.getUser('usuario');
            let description;
            if (target && target.id !== interaction.user.id) {
                description = `🔨 ${sender} le da un BONK a <@${target.id}>`;
            } else if (target) {
                description = `🔨 ${sender} se da un BONK a sí mismo`;
            } else {
                description = `🔨 ${sender} pide un bonk voluntario`;
            }

            const embed = EmbedUtils.createInfoEmbed("🔨 BONK", description)
                .setImage(url)
                .setFooter({ text: `Anime: ${anime_name ?? 'Desconocido'}`, iconURL: interaction.user.displayAvatarURL() });
            if (artist_href) embed.setURL(artist_href);

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            Logger.error(`[roleplay/bonk] ${error.message ?? error}`);
            await interaction.reply({ content: '❌ Ocurrió un error al obtener el GIF.', flags: 64 });
        }
    },
};
