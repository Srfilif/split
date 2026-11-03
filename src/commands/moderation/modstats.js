const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const ModerationService = require('../../services/ModerationService');
const EmbedUtils = require('../../utils/embeds');

const Logger = require('../../utils/logger');

const ACTION_EMOJI = {
    WARN:      '⚠️',
    KICK:      '👢',
    BAN:       '🔨',
    UNBAN:     '✅',
    TIMEOUT:   '⏱️',
    UNTIMEOUT: '🔊',
    SOFTBAN:   '🌊',
    AUTOMOD:   '🤖',
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('modstats')
        .setDescription('📊 Estadísticas de moderación de un moderador')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption(opt =>
            opt.setName('moderador')
                .setDescription('Moderador a consultar (por defecto: tú)')
                .setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: false });

        const target = interaction.options.getUser('moderador') ?? interaction.user;

        try {
            const { stats, total } = await ModerationService.getModeratorStats(
                interaction.guildId,
                target.id
            );

            if (total === 0) {
                return interaction.editReply({
                    embeds: [
                        EmbedUtils.createInfoEmbed(
                            `Estadísticas de ${target.username}`,
                            `${target} no ha realizado ninguna acción de moderación en este servidor.`
                        ),
                    ],
                });
            }

            // Crear barra de progreso proporcional
            const actionLines = stats
                .sort((a, b) => b._count.action - a._count.action)
                .map(s => {
                    const emoji = ACTION_EMOJI[s.action] ?? '•';
                    const count = s._count.action;
                    const pct   = Math.round((count / total) * 100);
                    const bar   = '█'.repeat(Math.floor(pct / 5)) + '░'.repeat(20 - Math.floor(pct / 5));
                    return `${emoji} **${s.action}**\n\`${bar}\` ${count} (${pct}%)`;
                })
                .join('\n\n');

            const embed = EmbedUtils.createInfoEmbed(
                `📊 Estadísticas de ${target.username}`,
                `**${total}** acciones de moderación en total\n\n${actionLines}`
            )
                .setThumbnail(target.displayAvatarURL({ dynamic: true, size: 128 }))
                .addFields(
                    { name: '🏆 Acción más usada', value: `${ACTION_EMOJI[stats[0]?.action] ?? ''} ${stats[0]?.action ?? 'N/A'}`, inline: true },
                    { name: '📋 Total acciones',   value: `${total}`,                                                               inline: true },
                );

            await interaction.editReply({ embeds: [embed] });
            Logger.command(interaction.user.tag, 'modstats', interaction.guild.name);
        } catch (err) {
            Logger.error(`[modstats] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudieron obtener las estadísticas.')],
            });
        }
    },
};