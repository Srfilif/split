const { SlashCommandBuilder } = require('discord.js');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const EmbedUtils = require('../../utils/embeds');
const Logger = require('../../utils/logger');


const dataFile = path.join(__dirname, '../../data/kiss.json');

// Cargar datos de besos
const loadKisses = () => {
    try {
        if (!fs.existsSync(dataFile)) {
            fs.writeFileSync(dataFile, JSON.stringify({}));
        }
        return JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    } catch (error) {
        Logger.error(`Error al cargar kiss.json: ${error.message ?? error}`);
        return {};
    }
};

// Guardar datos de besos
const saveKisses = (kisses) => {
    try {
        fs.writeFileSync(dataFile, JSON.stringify(kisses, null, 4));
    } catch (error) {
        Logger.error(`Error al guardar kiss.json: ${error.message ?? error}`);
    }
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kiss')
        .setDescription('Envía un beso a otro usuario.')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('El usuario al que quieres besar.')
                .setRequired(true)
        ),

    category: 'Acciones',
    cooldown: 5,
    permissions: [],

    async execute(interaction) {
        const sender = interaction.user;
        const receiver = interaction.options.getUser('usuario');

        if (sender.id === receiver.id) {
            return interaction.reply({ content: '❌ No puedes besarte a ti mismo... ¿o sí? 🤨', flags: 64 });
        }

        const kisses = loadKisses();
        const key = `${sender.id}_${receiver.id}`;

        // Incrementar contador de besos
        kisses[key] = (kisses[key] || 0) + 1;
        saveKisses(kisses);

        try {
            const imageResponse = await axios.get('https://nekos.best/api/v2/kiss');
            const imageUrl = imageResponse.data.results[0].url; // ✅ FIX

            const description = `💋 ${sender} besó dulcemente a ${receiver}.\n\n✨ Se han besado **${kisses[key]}** veces.`;

            const embed = EmbedUtils.createInfoEmbed(
                '💖 ¡Qué romántico!',
                description
            )
                .setImage(imageUrl)
                .setFooter({ text: '¡Qué romántico! ❤️', iconURL: sender.displayAvatarURL() });

            await interaction.reply({ embeds: [embed] });

        } catch (error) {
            Logger.error(`Error obteniendo la imagen: ${error.message ?? error}`);
            await interaction.reply({ content: '😢 No pude obtener una imagen de beso en este momento.', flags: 64 });
        }
    },
};
