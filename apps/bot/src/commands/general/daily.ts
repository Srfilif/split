import { SlashCommandBuilder } from 'discord.js';
import economyService from '../../services/economyService.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('daily')
        .setDescription('📅 Reclama tu recompensa diaria (más racha = más bonus)'),

    async execute(interaction) {
        await interaction.deferReply();

        try {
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

            const result = await economyService.claimDaily(interaction.guildId, interaction.user.id);

            if (result.error === 'EN_COOLDOWN') {
                const timeLeft = economyService.formatTimeLeft(result.nextClaim - Date.now());
                return interaction.editReply({
                    embeds: [
                        EmbedUtils.createWarningEmbed(
                            'Ya reclamaste hoy',
                            `Vuelve en **${timeLeft}** para mantener tu racha. 🔥`,
                        ),
                    ],
                });
            }

            const { settings, amount, streak, bonus, user } = result;

            const embed = EmbedUtils.createSuccessEmbed(
                'Recompensa diaria reclamada',
                `Recibiste ${economyService.fmt(settings, amount)}\n\n🔥 **Racha: ${streak} día(s)**${bonus > 0 ? ` (bonus +${bonus})` : ''}`,
            )
                .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true, size: 256 }))
                .addFields(
                    { name: '💵 En mano', value: user.cash.toLocaleString(), inline: true },
                    {
                        name: '📅 Próximo daily',
                        value: `<t:${Math.floor((Date.now() + 24 * 3600 * 1000) / 1000)}:R>`,
                        inline: true,
                    },
                );

            await interaction.editReply({ embeds: [embed] });
            Logger.command(interaction.user.tag, 'daily', interaction.guild.name);
        } catch (err) {
            Logger.error(`[daily] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo reclamar la recompensa.')],
            });
        }
    },
};
