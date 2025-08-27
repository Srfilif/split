const { SlashCommandBuilder } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');
const config = require('../../config/config.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('8ball')
        .setDescription('Responde a tu pregunta con una respuesta de la bola 8 mágica.')
        .addStringOption(option =>
            option.setName('pregunta')
                .setDescription('La pregunta que quieres hacerle a la bola 8.')
                .setRequired(true)
        ),

    category: 'Fun',
    cooldown: 3,

    async execute(interaction) {
        const question = interaction.options.getString('pregunta');
        const responses = [
            'Sí, sin duda.',
            'Claro que sí.',
            'Es un hecho.',
            'Sin duda.',
            'Puedes contar con ello.',
            'Como yo lo veo, sí.',
            'Lo más probable.',
            'Perspectiva buena.',
            'Sí.',
            'Las señales apuntan a sí.',
            'Respuesta confusa, intenta de nuevo.',
            'Pregunta de nuevo más tarde.',
            'Mejor no decirte ahora.',
            'No puedo predecir ahora.',
            'Concéntrate y pregunta de nuevo.',
            'No cuentes con ello.',
            'Mi respuesta es no.',
            'Mis fuentes dicen que no.',
            'Las perspectivas no son buenas.',
            'Muy dudoso.'
        ];

        const randomResponse = responses[Math.floor(Math.random() * responses.length)];

        const embed = EmbedUtils.createInfoEmbed(
            '🎱 Bola 8 Mágica',
            `**Tu pregunta:**\n\`${question}\`\n\n**Mi respuesta:**\n\`${randomResponse}\``
        );

        await interaction.reply({ embeds: [embed] });
    }
};