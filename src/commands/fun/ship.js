const { SlashCommandBuilder } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');
const config = require('../../config/config.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ship')
        .setDescription('Calcula la compatibilidad entre dos usuarios.')
        .addUserOption(option =>
            option.setName('usuario1')
                .setDescription('El primer usuario.')
                .setRequired(true)
        )
        .addUserOption(option =>
            option.setName('usuario2')
                .setDescription('El segundo usuario.')
                .setRequired(true)
        ),
    
    category: 'Fun',
    cooldown: 10,
    permissions: [],

    async execute(interaction) {
        const user1 = interaction.options.getUser('usuario1');
        const user2 = interaction.options.getUser('usuario2');

        if (user1.id === user2.id) {
            const errorEmbed = EmbedUtils.createErrorEmbed(
                'Error de compatibilidad',
                '¡No puedes emparejar a la misma persona consigo misma! Intenta con dos usuarios diferentes.'
            );
            return await interaction.reply({ embeds: [errorEmbed], ephemeral: true });
        }

        // Genera un número de compatibilidad pseudo-aleatorio basado en los IDs
        const seed = parseInt(user1.id.slice(0, 5)) + parseInt(user2.id.slice(0, 5));
        const compatibility = (seed % 100) + Math.floor(Math.random() * 10);
        const finalCompatibility = Math.min(100, compatibility);

        // Genera la barra de progreso
        const filledBlocks = Math.round(finalCompatibility / 10);
        const emptyBlocks = 10 - filledBlocks;
        const progressBar = '█'.repeat(filledBlocks) + '░'.repeat(emptyBlocks);

        let description = '';
        let heartEmoji = '';
        
        if (finalCompatibility < 10) {
            description = 'No hay química aquí. Es una lástima. 💔';
            heartEmoji = '💔';
        } else if (finalCompatibility < 30) {
            description = 'Hay una chispa, pero es muy, muy débil. Apenas se nota. 💔';
            heartEmoji = '💔';
        } else if (finalCompatibility < 50) {
            description = 'Podrían ser amigos... o quizás algo más. El futuro es incierto. 🤔';
            heartEmoji = '🤔';
        } else if (finalCompatibility < 70) {
            description = '¡Hay una buena conexión! Tienen mucho en común, y el potencial es real. 🥰';
            heartEmoji = '🥰';
        } else if (finalCompatibility < 90) {
            description = '¡Esto es un verdadero romance! Parece que están destinados a estar juntos. ❤️‍🔥';
            heartEmoji = '❤️‍🔥';
        } else {
            description = '¡Perfectos el uno para el otro! Un amor épico y legendario que ni siquiera los dioses podrían separar. 💞';
            heartEmoji = '💞';
        }
        
        const embed = EmbedUtils.createInfoEmbed(
            '❤️ Medidor de Compatibilidad',
            `${heartEmoji} ¡${user1.username} y ${user2.username} son **${finalCompatibility}%** compatibles!\n\n${progressBar} \`${finalCompatibility}%\`\n\n${description}`
        );

        await interaction.reply({ embeds: [embed] });
    }
};