import { SlashCommandBuilder } from 'discord.js';
import levelService from '../../services/levelService.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

const MEDALS = ['🥇', '🥈', '🥉'];

export default {
    data: new SlashCommandBuilder()
        .setName('leaderboard')
        .setDescription('🏆 Muestra el ranking de niveles del servidor')
        .addIntegerOption((opt) =>
            opt.setName('pagina').setDescription('Página del ranking a mostrar').setMinValue(1).setRequired(false),
        ),

    async execute(interaction) {
        await interaction.deferReply();

        try {
            const page = interaction.options.getInteger('pagina') ?? 1;
            const { entries, total, totalPages } = await levelService.getLeaderboard(interaction.guildId, page);

            if (total === 0) {
                return interaction.editReply({
                    embeds: [
                        EmbedUtils.createInfoEmbed(
                            'Ranking vacío',
                            'Aún nadie tiene XP en este servidor. ¡Envía mensajes para aparecer aquí!',
                        ),
                    ],
                });
            }

            if (entries.length === 0) {
                return interaction.editReply({
                    embeds: [
                        EmbedUtils.createWarningEmbed(
                            'Página inválida',
                            `Solo hay **${totalPages}** página(s) en el ranking.`,
                        ),
                    ],
                });
            }

            const lines = await Promise.all(
                entries.map(async (entry, i) => {
                    const position = (page - 1) * 10 + i + 1;
                    const badge = position <= 3 ? MEDALS[position - 1] : `**#${position}**`;
                    const user = await interaction.client.users.fetch(entry.userId).catch(() => null);
                    const name = user?.username ?? 'Usuario desconocido';
                    return `${badge} **${name}** — Nivel **${entry.level}** · ${entry.xp.toLocaleString()} XP`;
                }),
            );

            const embed = EmbedUtils.createInfoEmbed(`🏆 Ranking de ${interaction.guild.name}`, lines.join('\n'))
                .setThumbnail(interaction.guild.iconURL({ dynamic: true, size: 256 }))
                .addFields(
                    { name: '📄 Página', value: `${page} / ${totalPages}`, inline: true },
                    { name: '👥 Usuarios', value: `${total}`, inline: true },
                );

            await interaction.editReply({ embeds: [embed] });
            Logger.command(interaction.user.tag, 'leaderboard', interaction.guild.name);
        } catch (err) {
            Logger.error(`[leaderboard] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo obtener el ranking.')],
            });
        }
    },
};
