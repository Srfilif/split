import database from '../../database/index.js';
import {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
} from 'discord.js';
import ModerationService from '../../services/ModerationService.js';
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

const ACTION_COLOR = {
    WARN: '#FBBF24',
    KICK: '#FBBF24',
    BAN: '#F87171',
    UNBAN: '#34D399',
    TIMEOUT: '#FBBF24',
    UNTIMEOUT: '#22D3EE',
    SOFTBAN: '#F87171',
    AUTOMOD: '#A996FF',
};

const PAGE_SIZE = 5;

export default {
    data: new SlashCommandBuilder()
        .setName('cases')
        .setDescription('📁 Historial completo de casos de moderación de un usuario')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption((opt) => opt.setName('usuario').setDescription('Usuario a consultar').setRequired(true))
        .addStringOption((opt) =>
            opt
                .setName('filtro')
                .setDescription('Filtrar por tipo de acción')
                .setRequired(false)
                .addChoices(
                    { name: '📋 Todas', value: 'ALL' },
                    { name: '⚠️ Solo warns', value: 'WARN' },
                    { name: '👢 Solo kicks', value: 'KICK' },
                    { name: '🔨 Solo bans', value: 'BAN' },
                    { name: '⏱️ Solo timeouts', value: 'TIMEOUT' },
                    { name: '🌊 Solo softbans', value: 'SOFTBAN' },
                ),
        )
        .addBooleanOption((opt) =>
            opt
                .setName('privado')
                .setDescription('Mostrar respuesta solo para ti (por defecto: sí)')
                .setRequired(false),
        )
        .addIntegerOption((opt) =>
            opt.setName('pagina').setDescription('Página a mostrar').setMinValue(1).setRequired(false),
        ),

    async execute(interaction) {
        const ephemeral = interaction.options.getBoolean('privado') ?? true;
        await interaction.deferReply({ ephemeral });

        const targetUser = interaction.options.getUser('usuario');
        const filtro = interaction.options.getString('filtro') ?? 'ALL';
        const page = interaction.options.getInteger('pagina') ?? 1;

        try {
            await _renderCases(
                interaction,
                {
                    targetUser,
                    filtro,
                    page,
                    ephemeral,
                },
                false,
            );

            Logger.command(interaction.user.tag, 'cases', interaction.guild.name);
        } catch (err) {
            Logger.error(`[cases] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo obtener el historial de casos.')],
            });
        }
    },
};

async function _renderCases(interaction, opts, isUpdate) {
    const { targetUser, filtro, page } = opts;
    const prisma = database.getPrisma();

    // ── Filtros
    const where: Record<string, unknown> = {
        guildId: interaction.guildId,
        userId: targetUser.id,
    };
    if (filtro && filtro !== 'ALL') where.action = filtro;

    const skip = (page - 1) * PAGE_SIZE;

    const [cases, total, actionSummary, activeWarns] = await Promise.all([
        prisma.moderationCase.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            take: PAGE_SIZE,
            skip,
            include: { warning: true },
        }),
        prisma.moderationCase.count({ where }),
        // Resumen de acciones totales (sin filtro de acción)
        prisma.moderationCase.groupBy({
            by: ['action'],
            where: { guildId: interaction.guildId, userId: targetUser.id },
            _count: { action: true },
            orderBy: { _count: { action: 'desc' } },
        }),
        // Warns activos
        prisma.warning.count({
            where: { guildId: interaction.guildId, userId: targetUser.id, active: true },
        }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const config = await ModerationService.getConfig(interaction.guildId);

    // ── Calcular severidad del perfil
    const { riskLevel, riskColor } = _calculateRisk(actionSummary, activeWarns, config.warnLimit);

    // ── Embed
    const baseColor = filtro !== 'ALL' ? (ACTION_COLOR[filtro] ?? '#7C5CFF') : riskColor;

    const embed = EmbedUtils.createBasicEmbed(
        `📁 Casos de ${targetUser.username}`,
        [
            `${riskLevel}`,
            filtro !== 'ALL' ? `Filtro: **${ACTION_EMOJI[filtro]} ${filtro}**` : '',
            `Página **${page}/${totalPages}** · **${total}** caso${total !== 1 ? 's' : ''}`,
        ]
            .filter(Boolean)
            .join(' · '),
        baseColor,
    ).setThumbnail(targetUser.displayAvatarURL({ dynamic: true, size: 128 }));

    // ── Panel de resumen (solo si no hay filtro específico)
    if (filtro === 'ALL' && actionSummary.length) {
        const totalAll = actionSummary.reduce((acc, g) => acc + g._count.action, 0);
        const bars = actionSummary
            .map((g) => {
                const pct = Math.round((g._count.action / totalAll) * 10);
                const bar = '▓'.repeat(pct) + '░'.repeat(10 - pct);
                return `${ACTION_EMOJI[g.action] ?? '•'} \`${bar}\` **${g._count.action}**`;
            })
            .join('\n');

        embed.addFields(
            {
                name: '📊 Historial total',
                value: bars,
                inline: true,
            },
            {
                name: '⚠️ Warns activos',
                value: `**${activeWarns}** / ${config.warnLimit} (límite)`,
                inline: true,
            },
            {
                name: '🆔 Info',
                value: [
                    `**ID:** \`${targetUser.id}\``,
                    `**Cuenta:** <t:${Math.floor(targetUser.createdTimestamp / 1000)}:R>`,
                ].join('\n'),
                inline: true,
            },
        );

        embed.addFields({ name: '─────────────────────', value: `📋 **${total}** casos registrados`, inline: false });
    }

    // ── Lista de casos
    if (!cases.length) {
        embed.addFields({
            name: '❌ Sin resultados',
            value:
                filtro !== 'ALL'
                    ? `No hay casos de tipo **${filtro}** para este usuario.`
                    : 'Este usuario no tiene historial de moderación.',
            inline: false,
        });
    } else {
        embed.addFields(
            cases.map((c) => {
                const time = `<t:${Math.floor(c.createdAt.getTime() / 1000)}:R>`;
                const mod = c.executorId ? `<@${c.executorId}>` : '⚙️ Sistema';
                const lines = [
                    `**Moderador:** ${mod}`,
                    `**Razón:** ${c.reason ?? 'Sin razón'}`,
                    `**Fuente:** ${c.source}`,
                    `**Fecha:** ${time}`,
                ];

                if (c.warning) {
                    lines.push(`**Warn:** ${c.warning.active ? '🟢 Activo' : '🔴 Inactivo'}`);
                }

                const durationSeconds = (c.metadata as { durationSeconds?: number } | null)?.durationSeconds;
                if (durationSeconds) {
                    lines.push(`**Duración:** ${_formatDuration(durationSeconds)}`);
                }

                return {
                    name: `${ACTION_EMOJI[c.action] ?? '•'} Caso #${c.caseNumber} — ${c.action}`,
                    value: lines.join('\n'),
                    inline: false,
                };
            }),
        );
    }

    // ── Componentes: paginación + filtro rápido
    const components: ActionRowBuilder[] = [];

    // Filtro rápido por acción
    const filterSelect = new StringSelectMenuBuilder()
        .setCustomId(`cases_filter_${targetUser.id}`)
        .setPlaceholder(`${filtro === 'ALL' ? '📋 Todas las acciones' : `${ACTION_EMOJI[filtro]} ${filtro}`}`)
        .addOptions([
            { label: 'Todas', value: 'ALL', emoji: '📋', default: filtro === 'ALL' },
            { label: 'Warns', value: 'WARN', emoji: '⚠️', default: filtro === 'WARN' },
            { label: 'Kicks', value: 'KICK', emoji: '👢', default: filtro === 'KICK' },
            { label: 'Bans', value: 'BAN', emoji: '🔨', default: filtro === 'BAN' },
            { label: 'Timeouts', value: 'TIMEOUT', emoji: '⏱️', default: filtro === 'TIMEOUT' },
            { label: 'Softbans', value: 'SOFTBAN', emoji: '🌊', default: filtro === 'SOFTBAN' },
        ]);
    components.push(new ActionRowBuilder().addComponents(filterSelect));

    // Paginación
    if (totalPages > 1) {
        const paginationRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`cases_prev_${targetUser.id}_${page}_${filtro}`)
                .setLabel('◀ Anterior')
                .setStyle(ButtonStyle.Primary)
                .setDisabled(page <= 1),
            new ButtonBuilder()
                .setCustomId(`cases_page_${page}_of_${totalPages}`)
                .setLabel(`${page} / ${totalPages}`)
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(true),
            new ButtonBuilder()
                .setCustomId(`cases_next_${targetUser.id}_${page}_${filtro}`)
                .setLabel('Siguiente ▶')
                .setStyle(ButtonStyle.Primary)
                .setDisabled(page >= totalPages),
        );
        components.push(paginationRow);
    }

    const payload = { embeds: [embed], components };

    if (isUpdate) {
        await interaction.update(payload);
    } else {
        await interaction.editReply(payload);
    }
}

/**
 * Calcula el nivel de riesgo del perfil del usuario basado en sus acciones.
 */
function _calculateRisk(actionSummary, activeWarns, warnLimit) {
    const counts: Record<string, number> = {};
    for (const g of actionSummary) counts[g.action] = g._count.action;

    const hasBan = counts['BAN'] > 0;
    const hasSoftban = counts['SOFTBAN'] > 0;
    const hasKick = counts['KICK'] > 0;
    const warnRatio = activeWarns / warnLimit;

    if (hasBan || hasSoftban) {
        return { riskLevel: '🔴 **Perfil de Alto Riesgo**', riskColor: '#F87171' };
    }
    if (hasKick || warnRatio >= 0.66) {
        return { riskLevel: '🟠 **Perfil de Riesgo Moderado**', riskColor: '#FBBF24' };
    }
    if (activeWarns > 0 || counts['TIMEOUT'] > 0) {
        return { riskLevel: '🟡 **Perfil con Antecedentes**', riskColor: '#FBBF24' };
    }
    return { riskLevel: '🟢 **Perfil Limpio**', riskColor: '#34D399' };
}

function _formatDuration(seconds) {
    if (seconds < 60) return `${seconds}s`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}min`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
    return `${Math.floor(seconds / 86400)}d`;
}

export { _renderCases };
