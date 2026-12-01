// rps.js
import { SlashCommandBuilder } from 'discord.js';
import EmbedUtils from '../../utils/embeds.js';

export default {
    data: new SlashCommandBuilder()
        .setName('rps')
        .setDescription('Juega piedra, papel o tijera contra el bot.')
        .addStringOption((option) =>
            option
                .setName('opcion')
                .setDescription('Tu elección: piedra, papel o tijera.')
                .setRequired(true)
                .addChoices(
                    { name: 'Piedra', value: 'rock' },
                    { name: 'Papel', value: 'paper' },
                    { name: 'Tijera', value: 'scissors' },
                ),
        ),
    category: 'Fun',
    cooldown: 3,
    async execute(interaction) {
        const userChoice = interaction.options.getString('opcion');
        const botChoices = ['rock', 'paper', 'scissors'];
        const botChoice = botChoices[Math.floor(Math.random() * botChoices.length)];

        let result;
        if (userChoice === botChoice) {
            result = '¡Es un empate!';
        } else if (
            (userChoice === 'rock' && botChoice === 'scissors') ||
            (userChoice === 'paper' && botChoice === 'rock') ||
            (userChoice === 'scissors' && botChoice === 'paper')
        ) {
            result = '¡Ganaste!';
        } else {
            result = '¡Perdiste!';
        }
        const embed = EmbedUtils.createInfoEmbed(
            '🪨 Piedra, Papel o Tijera 📃✂️',
            `Tú elegiste: **${userChoice}**\nYo elegí: **${botChoice}**\n\n**${result}**`,
        );
        await interaction.reply({ embeds: [embed] });
    },
};
