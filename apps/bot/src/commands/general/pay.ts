import { SlashCommandBuilder } from 'discord.js';
import economyService from '../../services/economyService.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('pay')
        .setDescription('💸 Transfiere dinero a otro usuario')
        .addUserOption((opt) => opt.setName('usuario').setDescription('Destinatario').setRequired(true))
        .addIntegerOption((opt) =>
            opt
                .setName('cantidad')
                .setDescription('Cantidad a transferir')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(1000000),
        ),

    async execute(interaction) {
        await interaction.deferReply();

        try {
            const target = interaction.options.getUser('usuario');
            const amount = interaction.options.getInteger('cantidad');

            if (target.bot) {
                return interaction.editReply({
                    embeds: [
                        EmbedUtils.createErrorEmbed('Transferencia inválida', 'No puedes transferir dinero a bots.'),
                    ],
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

            const result = await economyService.pay(interaction.guildId, interaction.user.id, target.id, amount);

            if (result.error) {
                const messages = {
                    A_SI_MISMO: 'No puedes pagarte a ti mismo.',
                    CANTIDAD_INVALIDA: 'Cantidad inválida.',
                    FONDOS_INSUFICIENTES: 'No tienes suficiente dinero en mano.',
                };
                return interaction.editReply({
                    embeds: [
                        EmbedUtils.createErrorEmbed(
                            'No se pudo transferir',
                            messages[result.error] ?? 'Error desconocido.',
                        ),
                    ],
                });
            }

            const embed = EmbedUtils.createSuccessEmbed(
                'Transferencia realizada',
                `${interaction.user} → ${target}\n\n${economyService.fmt(result.settings, amount)}`,
            );

            await interaction.editReply({ embeds: [embed] });
            Logger.command(interaction.user.tag, 'pay', interaction.guild.name);
        } catch (err) {
            Logger.error(`[pay] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo completar la transferencia.')],
            });
        }
    },
};
