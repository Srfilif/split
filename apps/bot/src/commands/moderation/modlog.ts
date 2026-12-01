import database from '../../database/index.js';
import { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import EmbedUtils from '../../utils/embeds.js';

import Logger from '../../utils/logger.js';

const ACTION_EMOJI = {
    WARN: '⚠️',
    KICK: '👢',
    BAN: '🔨',
    UNBAN: '✅',
    TIMEOUT: '⏱️',
    UNTIMEOUT: '🔊',
    SOFTBAN: '🌊',
    AUTOMOD: '🤖',
};

const SOURCE_EMOJI = {
    MODERATOR: '👮',
    BOT: '🤖',
    AUTOMOD: '⚡',
    SYSTEM: '⚙️',
};

// Últimas N acciones por defecto
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 25;
const PAGE_SIZE = 10;

export default {
    data: new SlashCommandBuilder()
        .setName('modlog')
        .setDescription('📡 Muestra la actividad reciente del staff de moderación')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addIntegerOption((opt) =>
            opt
                .setName('limite')
                .setDescription(`Número de entradas a mostrar (máx ${MAX_LIMIT}, por defecto ${DEFAULT_LIMIT})`)
                .setMinValue(1)
                .setMaxValue(MAX_LIMIT)
                .setRequired(false),
        )
        .addStringOption((opt) =>
            opt
                .setName('periodo')
                .setDescription('Período de tiempo a mostrar')
                .setRequired(false)
                .addChoices(
                    { name: '⏰ Última hora', value: '1h' },
                    { name: '📅 Últimas 6 horas', value: '6h' },
                    { name: '🌅 Últimas 24 horas', value: '24h' },
                    { name: '📆 Últimos 7 días', value: '7d' },
                    { name: '🗓️ Últimos 30 días', value: '30d' },
                ),
        )
        .addBooleanOption((opt) =>
            opt
                .setName('solo_staff')
                .setDescription('Mostrar solo acciones de moderadores humanos (excluye Sistema/Automod)')
                .setRequired(false),
        ),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: false });

        const limit = interaction.options.getInteger('limite') ?? DEFAULT_LIMIT;
        const periodo = interaction.options.getString('periodo') ?? null;
        const soloStaff = interaction.options.getBoolean('solo_staff') ?? false;

        try {
            await _renderModlog(interaction, { limit, periodo, soloStaff, page: 1 }, false);
            Logger.command(interaction.user.tag, 'modlog', interaction.guild.name);
        } catch (err) {
            Logger.error(`[modlog] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo obtener el modlog.')],
            });
        }
    },
};

async function _renderModlog(interaction, opts, isUpdate) {
    const { limit, periodo, soloStaff, page } = opts;
    const prisma = database.getPrisma();

    // ── Filtro de tiempo
    const where: Record<string, unknown> = { guildId: interaction.guildId };

    if (periodo) {
        const PERIOD_MAP = {
            '1h': 1 * 60 * 60 * 1000,
            '6h': 6 * 60 * 60 * 1000,
            '24h': 24 * 60 * 60 * 1000,
            '7d': 7 * 24 * 60 * 60 * 1000,
            '30d': 30 * 24 * 60 * 60 * 1000,
        };
        where.createdAt = { gte: new Date(Date.now() - PERIOD_MAP[periodo]) };
    }

    if (soloStaff) {
        where.source = 'MODERATOR';
    }

    const [cases, total] = await Promise.all([
        prisma.moderationCase.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            take: limit,
            skip: (page - 1) * PAGE_SIZE,
            include: { warning: true },
        }),
        prisma.moderationCase.count({ where }),
    ]);

    // ── Estadísticas del período
    const actionSummary = await prisma.moderationCase.groupBy({
        by: ['action'],
        where,
        _count: { action: true },
        orderBy: { _count: { action: 'desc' } },
    });

    // ── Top moderadores del período
    const topMods = await prisma.moderationCase.groupBy({
        by: ['executorId'],
        where: { ...where, executorId: { not: null }, source: 'MODERATOR' },
        _count: { executorId: true },
        orderBy: { _count: { executorId: 'desc' } },
        take: 3,
    });

    const periodoLabel = _getPeriodoLabel(periodo);
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    // ── Embed principal
    const embed = EmbedUtils.createInfoEmbed(
        `📡 Modlog — ${interaction.guild.name}`,
        [`**${total}** acciones registradas ${periodoLabel}`, soloStaff ? '· Solo acciones de staff' : '']
            .filter(Boolean)
            .join(' '),
    );

    // ── Sección de estadísticas rápidas
    if (actionSummary.length) {
        const summaryText = actionSummary
            .map((g) => `${ACTION_EMOJI[g.action] ?? '•'} ${g.action}: **${g._count.action}**`)
            .join('  ·  ');
        embed.addFields({ name: '📊 Resumen del período', value: summaryText, inline: false });
    }

    // ── Top moderadores
    if (topMods.length) {
        const topText = topMods
            .map((m, i) => `**${['🥇', '🥈', '🥉'][i]}** <@${m.executorId}> — ${m._count.executorId} acciones`)
            .join('\n');
        embed.addFields({ name: '🏆 Staff más activo', value: topText, inline: false });
    }

    // ── Línea de separación visual
    embed.addFields({ name: '━━━━━━━━━━━━━━━━━━━━', value: `📋 Últimas **${cases.length}** entradas`, inline: false });

    // ── Entradas del log
    if (!cases.length) {
        embed.addFields({ name: '❌ Sin registros', value: 'No hay actividad en este período.', inline: false });
    } else {
        // Agrupar por día para mejor legibilidad
        const grouped = _groupByDay(cases);

        for (const [dayLabel, dayCases] of Object.entries(grouped)) {
            const lines = dayCases
                .map((c) => {
                    const emoji = ACTION_EMOJI[c.action] ?? '•';
                    const srcEmoji = SOURCE_EMOJI[c.source] ?? '⚙️';
                    const time = `<t:${Math.floor(c.createdAt.getTime() / 1000)}:t>`;
                    const mod = c.executorId ? `<@${c.executorId}>` : `${srcEmoji} Sistema`;
                    const target = `<@${c.userId}>`;
                    const reason = c.reason
                        ? c.reason.length > 40
                            ? `${c.reason.slice(0, 40)}…`
                            : c.reason
                        : 'Sin razón';

                    return `${time} ${emoji} **${c.action}** · ${target} por ${mod}\n> *${reason}* · Caso #${c.caseNumber}`;
                })
                .join('\n\n');

            embed.addFields({ name: `📅 ${dayLabel}`, value: lines, inline: false });
        }
    }

    // ── Paginación
    const paginationRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`modlog_prev_${page}`)
            .setLabel('◀ Anterior')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(page <= 1),
        new ButtonBuilder().setCustomId(`modlog_refresh`).setLabel('🔄 Actualizar').setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
            .setCustomId(`modlog_next_${page}`)
            .setLabel('Siguiente ▶')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(page >= totalPages),
    );

    const payload = {
        embeds: [embed],
        components: totalPages > 1 ? [paginationRow] : [],
    };

    if (isUpdate) {
        await interaction.update(payload);
    } else {
        await interaction.editReply(payload);
    }
}

/**
 * Agrupa casos por día (etiqueta legible).
 */
function _groupByDay(cases) {
    const groups: Record<
        string,
        Array<{
            createdAt: Date;
            action: string;
            source: string;
            executorId: string | null;
            userId: string;
            reason: string | null;
            caseNumber: number;
        }>
    > = {};
    for (const c of cases) {
        const d = c.createdAt;
        const now = new Date();
        let label;

        const isToday = d.toDateString() === now.toDateString();
        const yesterday = new Date(now);
        yesterday.setDate(now.getDate() - 1);
        const isYesterday = d.toDateString() === yesterday.toDateString();

        if (isToday) label = 'Hoy';
        else if (isYesterday) label = 'Ayer';
        else label = d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });

        if (!groups[label]) groups[label] = [];
        groups[label].push(c);
    }
    return groups;
}

function _getPeriodoLabel(periodo) {
    const MAP = {
        '1h': 'en la última hora',
        '6h': 'en las últimas 6 horas',
        '24h': 'en las últimas 24 horas',
        '7d': 'en los últimos 7 días',
        '30d': 'en los últimos 30 días',
    };
    return MAP[periodo] ?? 'en total';
}

export { _renderModlog };
