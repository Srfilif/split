import durationParser from '../../utils/durationParser.js';
const { parseDuration } = durationParser;
import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import giveawayService from '../../services/giveawayService.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('giveaway')
        .setDescription('🎉 Sistema de sorteos')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand((sc) =>
            sc
                .setName('start')
                .setDescription('Inicia un sorteo')
                .addStringOption((o) =>
                    o.setName('premio').setDescription('Premio del sorteo').setRequired(true).setMaxLength(200),
                )
                .addStringOption((o) =>
                    o.setName('duracion').setDescription('Duración: 90m, 2h, 1d 12h, 1w').setRequired(true),
                )
                .addIntegerOption((o) =>
                    o
                        .setName('ganadores')
                        .setDescription('Cantidad de ganadores (1–20)')
                        .setMinValue(1)
                        .setMaxValue(20)
                        .setRequired(false),
                )
                .addChannelOption((o) =>
                    o.setName('canal').setDescription('Canal donde publicar (vacío = aquí)').setRequired(false),
                )
                .addRoleOption((o) =>
                    o.setName('rol_requerido').setDescription('Rol necesario para participar').setRequired(false),
                ),
        )
        .addSubcommand((sc) =>
            sc
                .setName('end')
                .setDescription('Finaliza un sorteo inmediatamente')
                .addIntegerOption((o) =>
                    o.setName('id').setDescription('ID del giveaway (/giveaway list)').setRequired(true),
                ),
        )
        .addSubcommand((sc) =>
            sc
                .setName('reroll')
                .setDescription('Elige nuevos ganadores de un sorteo terminado')
                .addIntegerOption((o) =>
                    o.setName('id').setDescription('ID del giveaway (/giveaway list)').setRequired(true),
                ),
        )
        .addSubcommand((sc) => sc.setName('list').setDescription('Lista sorteos activos y recientes')),

    async execute(interaction) {
        await interaction.deferReply();
        const sub = interaction.options.getSubcommand();

        try {
            switch (sub) {
                case 'start':
                    return await _start(interaction);
                case 'end':
                    return await _end(interaction);
                case 'reroll':
                    return await _reroll(interaction);
                case 'list':
                    return await _list(interaction);
            }
        } catch (err) {
            Logger.error(`[giveaway] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo procesar el sorteo.')],
            });
        }
    },
};

// ─────────────────────────────────────────────
// Subcomandos
// ─────────────────────────────────────────────

async function _start(interaction) {
    // start hace su propio reply; le pasamos la interacción y manejamos el caso "duración inválida"
    // como reply efímero dentro del servicio
    const prize = interaction.options.getString('premio');
    const duration = interaction.options.getString('duracion');
    const winnerCount = interaction.options.getInteger('ganadores') ?? 1;
    const requiredRoleId = interaction.options.getRole('rol_requerido')?.id ?? null;

    // El servicio hace deferReply; si la duración es inválida responde con reply efímero,
    // pero como ya hicimos deferReply aquí, unificamos: validamos antes aquí.

    const seconds = parseDuration(duration);
    if (!seconds || seconds < 10 || seconds > 30 * 86400) {
        return interaction.editReply({
            embeds: [
                EmbedUtils.createErrorEmbed(
                    'Duración inválida',
                    'Formatos válidos: `90m`, `2h`, `1d 12h`, `1w`. Entre **10 segundos** y **30 días**. Unidades: s/m/h/d/w.',
                ),
            ],
        });
    }

    return giveawayService.start({
        interaction,
        prize,
        durationStr: duration,
        winnerCount,
        requiredRoleId,
    });
}

async function _end(interaction) {
    const id = interaction.options.getInteger('id');
    const result = await giveawayService.end(id, { guildId: interaction.guildId });

    if (!result)
        return interaction.editReply({
            embeds: [
                EmbedUtils.createWarningEmbed(
                    'No encontrado o ya finalizado',
                    `El giveaway **#${id}** no existe o ya terminó.`,
                ),
            ],
        });

    const { giveaway, winnerIds } = result;
    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                'Giveaway finalizado',
                winnerIds.length > 0
                    ? `🎉 Ganador(es) de **${giveaway.prize}**: ${winnerIds.map((w) => `<@${w}>`).join(', ')}`
                    : `El sorteo de **${giveaway.prize}** terminó sin participantes.`,
            ),
        ],
    });
}

async function _reroll(interaction) {
    const id = interaction.options.getInteger('id');
    const result = await giveawayService.reroll(id, { guildId: interaction.guildId });

    if (!result.success) {
        const reasons = {
            not_found: `El giveaway **#${id}** no existe.`,
            not_ended: `El giveaway **#${id}** aún está activo.`,
            no_participants: `El giveaway **#${id}** no tiene participantes a quienes hacer reroll.`,
        };
        return interaction.editReply({
            embeds: [
                EmbedUtils.createWarningEmbed(
                    'No se pudo hacer reroll',
                    reasons[result.reason] ?? 'Error desconocido.',
                ),
            ],
        });
    }

    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                '🔄 Reroll completado',
                `Nuevos ganadores de **${result.giveaway.prize}**: ${result.winnerIds.map((w) => `<@${w}>`).join(', ')}`,
            ),
        ],
    });
}

async function _list(interaction) {
    const active = await giveawayService.listActive(interaction.guildId);
    const ended = await giveawayService.listRecent(interaction.guildId, 5);

    const activeLines =
        active.length > 0
            ? active
                  .map((g) => {
                      const channelId = g.channelId;
                      const endsTs = Math.floor(new Date(g.endsAt).getTime() / 1000);
                      return `**#${g.id}** — **${g.prize}** en <#${channelId}> — termina <t:${endsTs}:R>`;
                  })
                  .join('\n')
            : '*No hay sorteos activos.*';

    const endedLines =
        ended.length > 0
            ? ended
                  .map((g) => {
                      const winners = Array.isArray(g.winners) ? g.winners : [];
                      const winnerText =
                          winners.length > 0 ? winners.map((w) => `<@${w}>`).join(', ') : 'sin ganadores';
                      return `**#${g.id}** — **${g.prize}** → ${winnerText}`;
                  })
                  .join('\n')
            : '*Sin sorteos terminados recientes.*';

    await interaction.editReply({
        embeds: [
            EmbedUtils.createInfoEmbed('🎉 Sorteos', 'Activos y terminados recientemente').addFields(
                { name: '🟢 Activos', value: activeLines.slice(0, 1024), inline: false },
                { name: '🏁 Terminados', value: endedLines.slice(0, 1024), inline: false },
            ),
        ],
    });
}
