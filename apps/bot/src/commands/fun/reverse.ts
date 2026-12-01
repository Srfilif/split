// reverse.js
import { SlashCommandBuilder } from 'discord.js';
import EmbedUtils from '../../utils/embeds.js';

export default {
    data: new SlashCommandBuilder()
        .setName('reverse')
        .setDescription('Invierte el texto que escribas.')
        .addStringOption(option =>
            option.setName('texto')
                .setDescription('El texto que quieres invertir.')
                .setRequired(true)
        ),
    category: 'Fun',
    cooldown: 3,
    async execute(interaction) {
        const text = interaction.options.getString('texto');
        const reversedText = text.split('').reverse().join('');
        const embed = EmbedUtils.createInfoEmbed(
            '🔄 Texto Invertido',
            `\`${reversedText}\``
        );
        await interaction.reply({ embeds: [embed] });
    }
};