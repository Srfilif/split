import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

const SLOWMODE_OPTIONS = [
    { name: 'Desactivado', value: 0 },
    { name: '5 segundos', value: 5 },
    { name: '10 segundos', value: 10 },
    { name: '15 segundos', value: 15 },
    { name: '30 segundos', value: 30 },
    { name: '1 minuto', value: 60 },
    { name: '5 minutos', value: 300 },
    { name: '10 minutos', value: 600 },
    { name: '15 minutos', value: 900 },
    { name: '30 minutos', value: 1800 },
    { name: '1 hora', value: 3600 },
    { name: '2 horas', value: 7200 },
    { name: '6 horas', value: 21600 },
];

export default {
    data: new SlashCommandBuilder()
        .setName('slowmode')
        .setDescription('🐢 Configura el modo lento de este canal')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
        .addStringOption((opt) =>
            opt
                .setName('duracion')
                .setDescription('Intervalo entre mensajes')
                .setRequired(true)
                .addChoices(...SLOWMODE_OPTIONS.map((o) => ({ name: o.name, value: String(o.value) }))),
        ),

    async execute(interaction) {
        await interaction.deferReply();

        const seconds = parseInt(interaction.options.getString('duracion'), 10);
        const channel = interaction.channel;

        try {
            await channel.setRateLimitPerUser(seconds, `Slowmode — por ${interaction.user.tag}`);

            const description =
                seconds === 0
                    ? `🐢 Modo lento **desactivado** en ${channel}.`
                    : `🐢 Modo lento de **${_format(seconds)}** activado en ${channel}.`;

            await interaction.editReply({
                embeds: [EmbedUtils.createSuccessEmbed('Modo lento actualizado', description)],
            });

            Logger.command(interaction.user.tag, 'slowmode', interaction.guild.name);
        } catch (err) {
            Logger.error(`[slowmode] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo configurar el modo lento.')],
            });
        }
    },
};

function _format(seconds) {
    if (seconds < 60) return `${seconds} segundos`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)} minutos`;
    return `${Math.floor(seconds / 3600)} horas`;
}
