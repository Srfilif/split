import { SlashCommandBuilder } from 'discord.js';
import economyService from '../../services/economyService.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

const MEDALS = ['🥇', '🥈', '🥉'];

export default {
    data: new SlashCommandBuilder()
        .setName('baltop')
        .setDescription('🏆 Ranking de riqueza del servidor')
        .addIntegerOption((opt) =>
            opt.setName('pagina').setDescription('Página a mostrar').setMinValue(1).setRequired(false),
        ),

    async execute(interaction) {
        await interaction.deferReply();

        try {
            const page = interaction.options.getInteger('pagina') ?? 1;
            const { entries, total, totalPages } = await economyService.getLeaderboard(interaction.guildId, page);

            if (total === 0) {
                return interaction.editReply({
                    embeds: [
                        EmbedUtils.createInfoEmbed(
                            'Ranking vacío',
                            'Aún nadie tiene dinero. Usa `/daily` para empezar.',
                        ),
                    ],
                });
            }
            if (entries.length === 0) {
                return interaction.editReply({
                    embeds: [EmbedUtils.createWarningEmbed('Página inválida', `Solo hay **${totalPages}** página(s).`)],
                });
            }

            const settings = await economyService.getSettings(interaction.guildId);

            const lines = await Promise.all(
                entries.map(async (entry, i) => {
                    const position = (page - 1) * 10 + i + 1;
                    const badge = position <= 3 ? MEDALS[position - 1] : `**#${position}**`;
                    const user = await interaction.client.users.fetch(entry.userId).catch(() => null);
                    const name = user?.username ?? 'Usuario desconocido';
                    const worth = (entry.cash + entry.bank).toLocaleString();
                    return `${badge} **${name}** — ${settings.currencyEmoji} ${worth}`;
                }),
            );

            const embed = EmbedUtils.createInfoEmbed(`🏆 Riqueza de ${interaction.guild.name}`, lines.join('\n'))
                .setThumbnail(interaction.guild.iconURL({ dynamic: true, size: 256 }))
                .addFields(
                    { name: '📄 Página', value: `${page} / ${totalPages}`, inline: true },
                    { name: '👥 Usuarios', value: `${total}`, inline: true },
                );

            await interaction.editReply({ embeds: [embed] });
            Logger.command(interaction.user.tag, 'baltop', interaction.guild.name);
        } catch (err) {
            Logger.error(`[baltop] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo cargar el ranking.')],
            });
        }
    },
};
