import { SlashCommandBuilder, type ChatInputCommandInteraction } from 'discord.js';
import { resolveLocale } from '@split/core';
import { t } from '../../i18n/messages.js';
import utilityService from '../../services/utilityService.js';
import EmbedUtils from '../../utils/embeds.js';

export default {
    data: new SlashCommandBuilder()
        .setName('divisa')
        .setDescription('Convierte entre monedas (USD, EUR, COP, MXN...)')
        .addNumberOption((o) =>
            o.setName('cantidad').setDescription('Cantidad').setRequired(true).setMinValue(0.000001),
        )
        .addStringOption((o) =>
            o.setName('de').setDescription('Moneda origen (ej. USD)').setRequired(true).setMaxLength(3),
        )
        .addStringOption((o) =>
            o.setName('a').setDescription('Moneda destino (ej. COP)').setRequired(true).setMaxLength(3),
        ),

    category: 'Utilidades',
    cooldown: 5,

    async execute(interaction: ChatInputCommandInteraction) {
        await interaction.deferReply();
        const locale = resolveLocale(interaction.locale);
        const result = await utilityService.core.convertCurrency.execute({
            amount: interaction.options.getNumber('cantidad', true),
            from: interaction.options.getString('de', true),
            to: interaction.options.getString('a', true),
        });
        if (!result.ok) {
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed(t(locale, 'common.error_title'), t(locale, `util.err.${result.error}`)),
                ],
            });
        }
        const v = result.value;
        const fmt = (n: number) => n.toLocaleString(locale === 'es' ? 'es-CO' : 'en-US', { maximumFractionDigits: 6 });
        return interaction.editReply({
            embeds: [
                EmbedUtils.createInfoEmbed(
                    `💱 ${t(locale, 'currency.title')}`,
                    t(locale, 'currency.line', {
                        amount: fmt(v.amount),
                        from: v.from,
                        to: v.to,
                        result: fmt(v.result),
                        rate: fmt(v.rate),
                    }),
                ),
            ],
        });
    },
};
