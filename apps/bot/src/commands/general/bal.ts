import { SlashCommandBuilder } from 'discord.js';
import economyService from '../../services/economyService.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('bal')
        .setDescription('💰 Muestra tu balance (o el de otro usuario)')
        .addUserOption((opt) =>
            opt.setName('usuario').setDescription('Usuario cuyo balance consultar').setRequired(false),
        ),

    async execute(interaction) {
        await interaction.deferReply();

        try {
            const target = interaction.options.getUser('usuario') ?? interaction.user;
            if (target.bot) {
                return interaction.editReply({
                    embeds: [EmbedUtils.createErrorEmbed('Sin economía', 'Los bots no participan en la economía.')],
                });
            }

            const enabled = await economyService.isEconomyEnabled(interaction.guildId);
            if (!enabled) {
                return interaction.editReply({
                    embeds: [
                        EmbedUtils.createWarningEmbed(
                            'Economía desactivada',
                            'La economía no está activa en este servidor.',
                        ),
                    ],
                });
            }

            const { settings, user, rank, netWorth } = await economyService.getBalance(interaction.guildId, target.id);

            const embed = EmbedUtils.createInfoEmbed(
                `💰 Balance de ${target.displayName}`,
                `Posición **#${rank}** en el ranking de riqueza`,
            )
                .setThumbnail(target.displayAvatarURL({ dynamic: true, size: 256 }))
                .addFields(
                    { name: `${settings.currencyEmoji} En mano`, value: user.cash.toLocaleString(), inline: true },
                    { name: '🏦 En el banco', value: user.bank.toLocaleString(), inline: true },
                    { name: '📊 Patrimonio', value: netWorth.toLocaleString(), inline: true },
                    { name: '🔥 Racha diaria', value: `${user.dailyStreak} día(s)`, inline: true },
                    { name: '📈 Total ganado', value: user.totalEarned.toLocaleString(), inline: true },
                    { name: '📉 Total gastado', value: user.totalSpent.toLocaleString(), inline: true },
                );

            await interaction.editReply({ embeds: [embed] });
            Logger.command(interaction.user.tag, 'bal', interaction.guild.name);
        } catch (err) {
            Logger.error(`[bal] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo obtener el balance.')],
            });
        }
    },
};
