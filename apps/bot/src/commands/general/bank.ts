import { SlashCommandBuilder } from 'discord.js';
import economyService from '../../services/economyService.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('bank')
        .setDescription('🏦 Guarda o retira dinero del banco')
        .addSubcommand((sub) =>
            sub
                .setName('depositar')
                .setDescription('Deposita dinero en el banco')
                .addIntegerOption((opt) =>
                    opt
                        .setName('cantidad')
                        .setDescription('Cantidad (o escribe "todo" usando max)')
                        .setRequired(true)
                        .setMinValue(1)
                        .setMaxValue(1000000),
                ),
        )
        .addSubcommand((sub) =>
            sub
                .setName('retirar')
                .setDescription('Retira dinero del banco')
                .addIntegerOption((opt) =>
                    opt
                        .setName('cantidad')
                        .setDescription('Cantidad a retirar')
                        .setRequired(true)
                        .setMinValue(1)
                        .setMaxValue(1000000),
                ),
        )
        .addSubcommand((sub) => sub.setName('saldo').setDescription('Muestra tu saldo en el banco')),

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

            const sub = interaction.options.getSubcommand();
            const settings = await economyService.getSettings(interaction.guildId);

            if (sub === 'saldo') {
                const { user, netWorth } = await economyService.getBalance(interaction.guildId, interaction.user.id);
                return interaction.editReply({
                    embeds: [
                        EmbedUtils.createInfoEmbed(
                            '🏦 Tu banco',
                            `${economyService.fmt(settings, user.bank)} en el banco\n${economyService.fmt(settings, user.cash)} en mano\n**Patrimonio:** ${netWorth.toLocaleString()}`,
                        ),
                    ],
                });
            }

            let amount = interaction.options.getInteger('cantidad');
            const { user } = await economyService.getBalance(interaction.guildId, interaction.user.id);

            if (sub === 'depositar') {
                // depositar todo el cash disponible si pidió más de lo que tiene
                if (amount > user.cash) amount = user.cash;
                if (amount <= 0) {
                    return interaction.editReply({
                        embeds: [EmbedUtils.createErrorEmbed('Sin fondos', 'No tienes dinero en mano para depositar.')],
                    });
                }
            } else {
                if (amount > user.bank) amount = user.bank;
                if (amount <= 0) {
                    return interaction.editReply({
                        embeds: [
                            EmbedUtils.createErrorEmbed('Banco vacío', 'No tienes suficiente dinero en el banco.'),
                        ],
                    });
                }
            }

            const sign = sub === 'depositar' ? amount : -amount;
            const result = await economyService.bankMove(interaction.guildId, interaction.user.id, sign);

            if (result.error) {
                const messages = {
                    CANTIDAD_INVALIDA: 'Cantidad inválida.',
                    FONDOS_INSUFICIENTES: 'No tienes suficiente dinero en mano.',
                    BANCO_INSUFICIENTE: 'No tienes suficiente dinero en el banco.',
                };
                return interaction.editReply({
                    embeds: [
                        EmbedUtils.createErrorEmbed(
                            'Operación fallida',
                            messages[result.error] ?? 'Error desconocido.',
                        ),
                    ],
                });
            }

            const verb = sub === 'depositar' ? 'depositaste' : 'retiraste';
            await interaction.editReply({
                embeds: [
                    EmbedUtils.createSuccessEmbed(
                        `🏦 ${sub === 'depositar' ? 'Depósito' : 'Retiro'} realizado`,
                        `${verb.charAt(0).toUpperCase() + verb.slice(1)} ${economyService.fmt(settings, amount)}\n\n💵 En mano: **${result.user.cash.toLocaleString()}**\n🏦 En banco: **${result.user.bank.toLocaleString()}**`,
                    ),
                ],
            });
            Logger.command(interaction.user.tag, `bank ${sub}`, interaction.guild.name);
        } catch (err) {
            Logger.error(`[bank] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo realizar la operación bancaria.')],
            });
        }
    },
};
