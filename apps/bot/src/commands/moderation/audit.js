const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
} = require('discord.js');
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

const ACTION_COLOR = {
    WARN:      '#ffff00',
    KICK:      '#ff8800',
    BAN:       '#ff0000',
    UNBAN:     '#00ff00',
    TIMEOUT:   '#ff8800',
    UNTIMEOUT: '#00ccff',
    SOFTBAN:   '#ff4444',
    AUTOMOD:   '#aa44ff',
};

const SOURCE_EMOJI = {
    MODERATOR: '👮',
    BOT:       '🤖',
    AUTOMOD:   '⚡',
    SYSTEM:    '⚙️',
};

const PAGE_SIZE = 6;

module.exports = {
    data: new SlashCommandBuilder()
        .setName('audit')
        .setDescription('🔎 Filtra y audita el registro de acciones de moderación')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addStringOption(opt =>
            opt.setName('accion')
                .setDescription('Tipo de acción a filtrar')
                .setRequired(false)
                .addChoices(
                    { name: '⚠️ Warn',       value: 'WARN' },
                    { name: '👢 Kick',        value: 'KICK' },
                    { name: '🔨 Ban',         value: 'BAN' },
                    { name: '✅ Unban',        value: 'UNBAN' },
                    { name: '⏱️ Timeout',     value: 'TIMEOUT' },
                    { name: '🔊 Untimeout',   value: 'UNTIMEOUT' },
                    { name: '🌊 Softban',     value: 'SOFTBAN' },
                    { name: '🤖 Automod',     value: 'AUTOMOD' },
                ))
        .addUserOption(opt =>
            opt.setName('moderador')
                .setDescription('Filtrar por moderador específico')
                .setRequired(false))
        .addUserOption(opt =>
            opt.setName('usuario')
                .setDescription('Filtrar por usuario sancionado')
                .setRequired(false))
        .addStringOption(opt =>
            opt.setName('fuente')
                .setDescription('Filtrar por fuente de la acción')
                .setRequired(false)
                .addChoices(
                    { name: '👮 Moderador', value: 'MODERATOR' },
                    { name: '🤖 Bot',       value: 'BOT' },
                    { name: '⚡ Automod',   value: 'AUTOMOD' },
                    { name: '⚙️ Sistema',   value: 'SYSTEM' },
                ))
        .addIntegerOption(opt =>
            opt.setName('pagina')
                .setDescription('Página de resultados')
                .setMinValue(1)
                .setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: false });

        const action      = interaction.options.getString('accion')    ?? null;
        const moderator   = interaction.options.getUser('moderador')   ?? null;
        const targetUser  = interaction.options.getUser('usuario')     ?? null;
        const source      = interaction.options.getString('fuente')    ?? null;
        const page        = interaction.options.getInteger('pagina')   ?? 1;

        try {
            await _renderAuditPage(interaction, {
                action, moderator, targetUser, source, page,
            }, false);

            Logger.command(interaction.user.tag, 'audit', interaction.guild.name);
        } catch (err) {
            Logger.error(`[audit] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo obtener el registro de auditoría.')],
            });
        }
    },
};

/**
 * Construye y envía la página de auditoría.
 * @param {import('discord.js').Interaction} interaction
 * @param {object} filters
 * @param {boolean} isUpdate  - true si es una actualización de componente
 */
async function _renderAuditPage(interaction, filters, isUpdate) {
    const { action, moderator, targetUser, source, page } = filters;
    const skip = (page - 1) * PAGE_SIZE;

    // Construir where dinámico
    const where = { guildId: interaction.guildId };
    if (action)     where.action     = action;
    if (source)     where.source     = source;
    if (moderator)  where.executorId = moderator.id;
    if (targetUser) where.userId     = targetUser.id;

    const { PrismaClient } = require('@prisma/client');
    const prisma = new PrismaClient();

    const [cases, total] = await Promise.all([
        prisma.moderationCase.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            take: PAGE_SIZE,
            skip,
            include: { warning: true },
        }),
        prisma.moderationCase.count({ where }),
    ]);

    await prisma.$disconnect();

    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    // ── Título dinámico según filtros activos
    const activeFilters = [
        action     && `Acción: **${ACTION_EMOJI[action]} ${action}**`,
        moderator  && `Moderador: **${moderator.username}**`,
        targetUser && `Usuario: **${targetUser.username}**`,
        source     && `Fuente: **${SOURCE_EMOJI[source]} ${source}**`,
    ].filter(Boolean);

    const filterText = activeFilters.length
        ? activeFilters.join(' · ')
        : 'Sin filtros — mostrando todas las acciones';

    const color = action ? (ACTION_COLOR[action] ?? '#5865F2') : '#5865F2';

    const embed = EmbedUtils.createBasicEmbed(
        `🔎 Auditoría — ${interaction.guild.name}`,
        `${filterText}\n\n**${total}** resultado${total !== 1 ? 's' : ''} · Página **${page}/${totalPages}**`,
        color
    );

    if (!cases.length) {
        embed.setDescription(`${filterText}\n\n> ❌ No se encontraron registros con los filtros aplicados.`);
    } else {
        embed.addFields(
            cases.map(c => {
                const lines = [
                    `**Usuario:** <@${c.userId}>`,
                    `**Moderador:** ${c.executorId ? `<@${c.executorId}>` : `${SOURCE_EMOJI[c.source]} Sistema`}`,
                    `**Razón:** ${c.reason ?? 'Sin razón'}`,
                    `**Fecha:** <t:${Math.floor(c.createdAt.getTime() / 1000)}:R>`,
                ];
                if (c.warning) {
                    lines.push(`**Warn:** ${c.warning.active ? '🟢 Activo' : '🔴 Inactivo'}`);
                }
                return {
                    name: `${ACTION_EMOJI[c.action] ?? '•'} [#${c.caseNumber}] ${c.action} · ${SOURCE_EMOJI[c.source] ?? ''} ${c.source}`,
                    value: lines.join('\n'),
                    inline: false,
                };
            })
        );
    }

    // ── Resumen rápido si no hay filtro de acción
    if (!action && total > 0) {
        const { PrismaClient: PC2 } = require('@prisma/client');
        const p2 = new PC2();
        const grouped = await p2.moderationCase.groupBy({
            by: ['action'],
            where: { guildId: interaction.guildId },
            _count: { action: true },
            orderBy: { _count: { action: 'desc' } },
        });
        await p2.$disconnect();

        const summary = grouped
            .slice(0, 5)
            .map(g => `${ACTION_EMOJI[g.action] ?? '•'} **${g.action}**: ${g._count.action}`)
            .join('  ·  ');

        embed.addFields({ name: '📊 Resumen global', value: summary, inline: false });
    }

    // ── Botones de paginación
    const paginationRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`audit_first_${page}`)
            .setLabel('⏮')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(page <= 1),
        new ButtonBuilder()
            .setCustomId(`audit_prev_${page}`)
            .setLabel('◀ Anterior')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(page <= 1),
        new ButtonBuilder()
            .setCustomId(`audit_next_${page}`)
            .setLabel('Siguiente ▶')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(page >= totalPages),
        new ButtonBuilder()
            .setCustomId(`audit_last_${totalPages}`)
            .setLabel('⏭')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(page >= totalPages),
    );

    // ── Select de filtro rápido por acción
    const filterRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('audit_filter_action')
            .setPlaceholder('🔍 Filtrar rápido por acción...')
            .addOptions([
                { label: 'Todas las acciones', description: 'Sin filtro de acción', value: 'ALL',      emoji: '📋' },
                { label: 'Warns',              description: 'Solo advertencias',    value: 'WARN',     emoji: '⚠️' },
                { label: 'Kicks',              description: 'Solo expulsiones',     value: 'KICK',     emoji: '👢' },
                { label: 'Bans',               description: 'Solo baneos',          value: 'BAN',      emoji: '🔨' },
                { label: 'Unbans',             description: 'Solo desbaneos',       value: 'UNBAN',    emoji: '✅' },
                { label: 'Timeouts',           description: 'Solo timeouts',        value: 'TIMEOUT',  emoji: '⏱️' },
                { label: 'Softbans',           description: 'Solo softbans',        value: 'SOFTBAN',  emoji: '🌊' },
                { label: 'Automod',            description: 'Solo automod',         value: 'AUTOMOD',  emoji: '🤖' },
            ])
    );

    const components = [filterRow];
    if (totalPages > 1) components.push(paginationRow);

    const payload = { embeds: [embed], components };

    if (isUpdate) {
        await interaction.update(payload);
    } else {
        await interaction.editReply(payload);
    }
}

// Exportar helper para el handler de componentes
module.exports._renderAuditPage = _renderAuditPage;