import { SlashCommandBuilder, type ChatInputCommandInteraction } from 'discord.js';
import { resolveLocale } from '@split/core';
import { t } from '../../i18n/messages.js';
import utilityService from '../../services/utilityService.js';
import EmbedUtils from '../../utils/embeds.js';

export default {
    data: new SlashCommandBuilder()
        .setName('cripto')
        .setDescription('Precio de una criptomoneda (usa el id de CoinGecko: bitcoin, ethereum, solana...)')
        .addStringOption((o) =>
            o.setName('moneda').setDescription('Id de la moneda').setRequired(true).setMaxLength(60),
        )
        .addStringOption((o) =>
            o
                .setName('en')
                .setDescription('Divisa de referencia')
                .addChoices(
                    { name: 'USD', value: 'usd' },
                    { name: 'EUR', value: 'eur' },
                    { name: 'COP', value: 'cop' },
                    { name: 'MXN', value: 'mxn' },
                ),
        ),

    category: 'Utilidades',
    cooldown: 5,

    async execute(interaction: ChatInputCommandInteraction) {
        await interaction.deferReply();
        const locale = resolveLocale(interaction.locale);
        const result = await utilityService.core.cryptoPrice.execute({
            coin: interaction.options.getString('moneda', true),
            currency: interaction.options.getString('en') ?? 'usd',
        });
        if (!result.ok) {
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed(t(locale, 'common.error_title'), t(locale, `util.err.${result.error}`)),
                ],
            });
        }
        const v = result.value;
        const change =
            v.change24hPercent === null
                ? 'n/a'
                : `${v.change24hPercent >= 0 ? '+' : ''}${v.change24hPercent.toFixed(2)}`;
        return interaction.editReply({
            embeds: [
                EmbedUtils.createInfoEmbed(
                    `🪙 ${t(locale, 'crypto.title', { coin: v.coin })}`,
                    t(locale, 'crypto.line', {
                        price: v.price.toLocaleString(locale === 'es' ? 'es-CO' : 'en-US', {
                            maximumFractionDigits: 8,
                        }),
                        currency: v.currency,
                        change,
                    }),
                ),
            ],
        });
    },
};
