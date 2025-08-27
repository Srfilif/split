// roast.js
const { SlashCommandBuilder } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('roast')
        .setDescription('El bot suelta un insulto divertido a un usuario.')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('El usuario que será "rostizado".')
                .setRequired(true)
        ),
    category: 'Fun',
    cooldown: 5,
    async execute(interaction) {
        const targetUser = interaction.options.getUser('usuario');
        const roasts = [
            `Si la inteligencia fuera dinero, ${targetUser.username} estaría en bancarrota.`,
            `¿Tu cerebro es tan pequeño que puedes usar una galleta como sombrero?`,
            `${targetUser.username}, si fueras un sabor de helado, serías el de vainilla... sin la vainilla.`,
            `Tu cara es tan simétrica que parece que la dibujaron con un compás... roto.`,
            '¿Qué se siente ser la prueba de que la evolución puede ir al revés?'
        ];
        const randomRoast = roasts[Math.floor(Math.random() * roasts.length)];
        const embed = EmbedUtils.createInfoEmbed(
            `🔥 Roast para ${targetUser.username}`,
            randomRoast
        );
        await interaction.reply({ embeds: [embed] });
    }
};