// updates.js
import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import fs from 'fs';
import path from 'path';
import EmbedUtils from '../../utils/embeds.js'; // tu helper de embeds

export default {
    data: new SlashCommandBuilder().setName('updates').setDescription('Muestra las actualizaciones del bot.'),
    category: 'Info',
    cooldown: 5,

    async execute(interaction) {
        const updatesPath = path.join(__dirname, '../../updates');
        let files = fs.readdirSync(updatesPath).filter((f) => f.endsWith('.md'));

        if (files.length === 0) {
            const embed = EmbedUtils.createInfoEmbed('📢 Updates', 'No hay actualizaciones aún.');
            return interaction.reply({ embeds: [embed], flags: 64 });
        }

        // Ordenar por fecha descendente (ejemplo: 2025-08-29.md)
        files = files.sort(
            (a, b) => new Date(b.replace('.md', '')).getTime() - new Date(a.replace('.md', '')).getTime(),
        );

        let index = 0;

        const renderEmbed = (i) => {
            const filePath = path.join(updatesPath, files[i]);
            const content = fs.readFileSync(filePath, 'utf8');

            return new EmbedBuilder()
                .setTitle(`📢 Update - ${files[i].replace('.md', '')}`)
                .setDescription(`\`\`\`md\n${content.slice(0, 4000)}\n\`\`\``) // Discord límite
                .setColor('Blue')
                .setFooter({ text: `Update ${i + 1} de ${files.length}` });
        };

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('prev').setLabel('⬅️').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('next').setLabel('➡️').setStyle(ButtonStyle.Secondary),
        );

        const message = await interaction.reply({ embeds: [renderEmbed(index)], components: [row], fetchReply: true });

        const collector = message.createMessageComponentCollector({ time: 60_000 });

        collector.on('collect', async (btnInt) => {
            if (btnInt.user.id !== interaction.user.id) {
                return btnInt.reply({
                    content: '❌ Solo quien ejecutó el comando puede usar estos botones.',
                    flags: 64,
                });
            }

            if (btnInt.customId === 'prev') index = (index - 1 + files.length) % files.length;
            if (btnInt.customId === 'next') index = (index + 1) % files.length;

            await btnInt.update({ embeds: [renderEmbed(index)], components: [row] });
        });
    },
};
