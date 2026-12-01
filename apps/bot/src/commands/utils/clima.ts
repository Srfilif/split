import { SlashCommandBuilder, type ChatInputCommandInteraction } from 'discord.js';
import { celsiusToFahrenheit, describeWeather, resolveLocale } from '@split/core';
import { t } from '../../i18n/messages.js';
import utilityService from '../../services/utilityService.js';
import EmbedUtils from '../../utils/embeds.js';

export default {
    data: new SlashCommandBuilder()
        .setName('clima')
        .setDescription('Clima actual de una ciudad')
        .addStringOption((o) => o.setName('ciudad').setDescription('Ciudad').setRequired(true).setMaxLength(80)),

    category: 'Utilidades',
    cooldown: 5,

    async execute(interaction: ChatInputCommandInteraction) {
        await interaction.deferReply();
        const locale = resolveLocale(interaction.locale);
        const result = await utilityService.core.weather.execute({
            city: interaction.options.getString('ciudad', true),
            language: locale,
        });
        if (!result.ok) {
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed(t(locale, 'common.error_title'), t(locale, `util.err.${result.error}`)),
                ],
            });
        }
        const { place, weather } = result.value;
        const sky = describeWeather(weather.weatherCode, locale);
        const temp = (c: number) => `${Math.round(c)}°C / ${celsiusToFahrenheit(c)}°F`;
        const where = place.country ? `${place.name}, ${place.country}` : place.name;
        return interaction.editReply({
            embeds: [
                EmbedUtils.createInfoEmbed(
                    `${sky.emoji} ${t(locale, 'weather.title', { place: where })}`,
                    [
                        `**${sky.text}**`,
                        `${t(locale, 'weather.temp')}: ${temp(weather.temperatureC)}`,
                        `${t(locale, 'weather.feels')}: ${temp(weather.feelsLikeC)}`,
                        `${t(locale, 'weather.humidity')}: ${Math.round(weather.humidityPercent)}%`,
                        `${t(locale, 'weather.wind')}: ${Math.round(weather.windKmh)} km/h`,
                    ].join('\n'),
                ),
            ],
        });
    },
};
