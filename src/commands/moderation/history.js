const { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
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

const PAGE_SIZE = 5;

module.exports = {
    data: new SlashCommandBuilder()
        .setName('history')
        .setDescription('📜 Muestra el historial de moderación completo de un usuario')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption(opt =>
            opt.setName('usuario').setDescription('Usuario a consultar').setRequired(true))
        .addIntegerOption(opt =>
            opt.setName('pagina').setDescription('Página (por defecto: 1)').setMinValue(1).setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply({ flags: 64 });

        const target = interaction.options.getUser('usuario');
        const page   = interaction.options.getInteger('pagina') ?? 1;

        try {
            await _showHistoryPage(interaction, target, page, false);
            Logger.command(interaction.user.tag, 'history', interaction.guild.name);
        } catch (err) {
            Logger.error(`[history] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo obtener el historial.')],
            });
        }
    },
};

async function _showHistoryPage(interaction, target, page, isFollowUp) {
    const { cases, total } = await ModerationService.getUserHistory(
        interaction.guildId,
        target.id,
        page,
        PAGE_SIZE
    );

    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    const embed = EmbedUtils.createInfoEmbed(
        `Historial de ${target.username}`,
        total === 0
            ? `${target} no tiene ningún registro de moderación en este servidor.`
            : `**${total}** acciones registradas | Página **${page}/${totalPages}**`
    ).setThumbnail(target.displayAvatarURL({ dynamic: true, size: 128 }));

    if (cases.length) {
        embed.addFields(
            cases.map(c => ({
                name: `${ACTION_EMOJI[c.action] ?? '•'} ${c.action} — Caso #${c.caseNumber}`,
                value: [
                    `**Moderador:** ${c.executorId ? `<@${c.executorId}>` : 'Sistema'}`,
                    `**Razón:** ${c.reason ?? 'Sin razón'}`,
                    `**Fuente:** ${c.source}`,
                    `**Fecha:** <t:${Math.floor(c.createdAt.getTime() / 1000)}:R>`,
                ].join('\n'),
                inline: false,
            }))
        );
    }

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`history_prev_${target.id}_${page}`)
            .setLabel('◀ Anterior')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(page <= 1),
        new ButtonBuilder()
            .setCustomId(`history_next_${target.id}_${page}`)
            .setLabel('Siguiente ▶')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(page >= totalPages),
    );

    const reply = { embeds: [embed], components: total > PAGE_SIZE ? [row] : [] };

    if (isFollowUp) {
        await interaction.update(reply);
    } else {
        await interaction.editReply(reply);
    }
}