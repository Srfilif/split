import { SlashCommandBuilder } from 'discord.js';
import economyService from '../../services/economyService.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder().setName('work').setDescription('💼 Trabaja para ganar dinero (con cooldown)'),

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

            const result = await economyService.work(interaction.guildId, interaction.user.id);

            if (result.error === 'EN_COOLDOWN') {
                const timeLeft = economyService.formatTimeLeft(result.nextWork - Date.now());
                return interaction.editReply({
                    embeds: [
                        EmbedUtils.createWarningEmbed('Estás cansado', `Descansa y vuelve en **${timeLeft}**. 💤`),
                    ],
                });
            }

            const { settings, amount, phrase, user } = result;

            const embed = EmbedUtils.createSuccessEmbed(
                '💼 A trabajar',
                `**${interaction.user.displayName}** ${phrase} y ganó ${economyService.fmt(settings, amount)}`,
            )
                .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true, size: 256 }))
                .addFields({ name: '💵 En mano', value: user.cash.toLocaleString(), inline: true });

            await interaction.editReply({ embeds: [embed] });
            Logger.command(interaction.user.tag, 'work', interaction.guild.name);
        } catch (err) {
            Logger.error(`[work] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo realizar el trabajo.')],
            });
        }
    },
};
