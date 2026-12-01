/**
 * Fachada de giveaways: conserva la API legacy delegando en los casos
 * de uso de @split/core. El I/O de Discord (paneles, anuncios) queda aquí.
 */
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { createGiveawaysModule } from '@split/core';
import db from '../database/index.js';
import EmbedUtils from '../utils/embeds.js';
import Logger from '../utils/logger.js';
import _redis from '../jobs/redis.js';
const { QUEUE_GIVEAWAYS, getQueue } = _redis;

import _durationParser from '../utils/durationParser.js';
const { parseDuration } = _durationParser;

const SWEEP_JOB = 'giveaway-sweep';
const CHECK_INTERVAL_MS = 30 * 1000; // revisa giveaways vencidos cada 30s

let mod: ReturnType<typeof createGiveawaysModule> | null = null;

function ctx() {
    if (!mod) mod = createGiveawaysModule({ prisma: db.getPrisma() });
    return mod;
}

class GiveawayService {
    queue!: any;
    client!: any;

    constructor() {
        this.queue = null;
        this.client = null;
    }

    // ─────────────────────────────────────────
    // SCHEDULER
    // ─────────────────────────────────────────

    /**
     * Inicia el sweep que finaliza giveaways vencidos.
     * (No puede llamarse `start` porque choca con el start() de panel de abajo:
     *  en una clase, el segundo método sobrescribe al primero en silencio.)
     */
    startScheduler(client, queue: any = null) {
        if (this.queue) return;
        this.client = client;
        this.queue = queue ?? getQueue(QUEUE_GIVEAWAYS);
        this.queue.process(SWEEP_JOB, () => this._processExpired());
        this.queue
            .add(SWEEP_JOB, {}, { jobId: SWEEP_JOB, repeat: { everyMs: CHECK_INTERVAL_MS } })
            .catch((err) => Logger.error(`[GiveawayService] No se programó el sweep: ${err.message}`));
        this._processExpired(); // primera pasada al arrancar
        Logger.info(`[GiveawayService] Sweep programado (cada ${CHECK_INTERVAL_MS / 1000}s)`);
    }

    async stop() {
        if (this.queue) {
            await this.queue.close();
            this.queue = null;
            Logger.info('[GiveawayService] Sweep detenido');
        }
    }

    async _processExpired() {
        if (!this.client) return;
        try {
            const result = await ctx().finishExpired.execute({ guildIds: [...this.client.guilds.cache.keys()] });
            for (const failed of result.failed) {
                Logger.error(`[GiveawayService] Error finalizando giveaway #${failed.id}: ${failed.error}`);
            }
        } catch (err) {
            Logger.error(`[GiveawayService] Error consultando vencidos: ${err.message}`);
        }
    }

    // ─────────────────────────────────────────
    // INICIO
    // ─────────────────────────────────────────

    /**
     * Inicia un giveaway y publica su panel.
     */
    async start({ interaction, prize, durationStr, winnerCount, requiredRoleId }) {
        const seconds = parseDuration(durationStr);
        const channel = interaction.options.getChannel('canal') ?? interaction.channel;
        const created = await ctx().start.execute({
            guildId: interaction.guildId,
            channelId: channel.id,
            prize,
            durationSeconds: seconds,
            winnerCount,
            hostId: interaction.user.id,
            requiredRoleId: requiredRoleId ?? null,
        });
        if (!created.created) {
            const invalid = created.error === 'INVALID_DURATION';
            return interaction.reply({
                embeds: [
                    invalid
                        ? EmbedUtils.createErrorEmbed(
                              'Duración inválida',
                              'Formatos válidos: `90m`, `2h`, `1d 12h`, `1w`. Unidades: s/m/h/d/w (segundos, minutos, horas, días, semanas).',
                          )
                        : EmbedUtils.createErrorEmbed(
                              'Duración fuera de rango',
                              'Entre **10 segundos** y **30 días**.',
                          ),
                ],
                flags: 64,
            });
        }
        const giveaway = created.giveaway;

        await interaction.deferReply();

        const embed = this._buildPanelEmbed({
            prize,
            endsAt: giveaway.endsAt,
            winnerCount,
            hostId: interaction.user.id,
            requiredRoleId,
            entries: 0,
        });

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`giveaway_join_${giveaway.id}`)
                .setLabel('Participar')
                .setEmoji('🎉')
                .setStyle(ButtonStyle.Primary),
        );

        const panelMessage = await channel.send({
            content: requiredRoleId ? `<@&${requiredRoleId}> ¡Nuevo sorteo!` : '🎉 ¡Nuevo sorteo!',
            embeds: [embed],
            components: [row],
        });

        await this._setMessageId(giveaway.id, panelMessage.id);

        await interaction.editReply({
            embeds: [
                EmbedUtils.createSuccessEmbed(
                    'Giveaway iniciado',
                    `🎉 Sorteo de **${prize}** publicado en ${channel}.\nTermina <t:${Math.floor(giveaway.endsAt.getTime() / 1000)}:R>.`,
                ),
            ],
        });

        Logger.info(
            `[GiveawayService] Giveaway #${giveaway.id} iniciado por ${interaction.user.tag} en ${interaction.guild.name}`,
        );
        return giveaway;
    }

    /**
     * @private
     */
    async _setMessageId(giveawayId, messageId) {
        await ctx().setPanelMessage.execute({ giveawayId, messageId });
    }

    // ─────────────────────────────────────────
    // LISTADOS (para /giveaway list)
    // ─────────────────────────────────────────

    async listActive(guildId) {
        return ctx().finder.getActive(guildId);
    }

    async listRecent(guildId, limit = 10) {
        return ctx().finder.getRecentEnded(guildId, limit);
    }

    // ─────────────────────────────────────────
    // PARTICIPAR
    // ─────────────────────────────────────────

    /**
     * Procesa el botón de participación (customId: giveaway_join_<id>).
     */
    async handleJoin(interaction) {
        const giveawayId = parseInt(interaction.customId.split('_')[2], 10);
        const member = interaction.member;
        const result = await ctx().enter.execute({
            giveawayId,
            userId: interaction.user.id,
            hasRole: (roleId) => Boolean(member?.roles?.cache?.has(roleId)),
        });

        if (!result.ok) {
            if (result.error === 'ENDED') {
                return interaction.reply({
                    embeds: [EmbedUtils.createWarningEmbed('Sorteo finalizado', 'Este giveaway ya terminó.')],
                    flags: 64,
                });
            }
            if (result.error === 'MISSING_ROLE') {
                return interaction.reply({
                    embeds: [
                        EmbedUtils.createErrorEmbed(
                            'Requisito',
                            `Necesitas el rol <@&${result.roleId}> para participar.`,
                        ),
                    ],
                    flags: 64,
                });
            }
            return interaction.reply({
                embeds: [
                    EmbedUtils.createWarningEmbed(
                        'Ya participas',
                        `Ya estás participando en el sorteo de **${result.prize}**.`,
                    ),
                ],
                flags: 64,
            });
        }

        await interaction.reply({
            embeds: [
                EmbedUtils.createSuccessEmbed(
                    '¡Participación registrada!',
                    `🎉 Estás participando en el sorteo de **${result.giveaway.prize}**.\n👥 Participantes: **${result.entries}**`,
                ),
            ],
            flags: 64,
        });

        // Actualizar contador en el panel (sin bloquear la respuesta)
        this._updatePanelCount(result.giveaway, result.entries).catch(() => {});
    }

    /**
     * Actualiza el número de participantes en el embed del panel.
     * @private
     */
    async _updatePanelCount(giveaway, entries) {
        const channel = this.client?.guilds.cache.get(giveaway.guildId)?.channels.cache.get(giveaway.channelId);
        if (!channel) return;

        const message = await channel.messages.fetch(giveaway.messageId).catch(() => null);
        if (!message) return;

        const embed = this._buildPanelEmbed({
            prize: giveaway.prize,
            endsAt: giveaway.endsAt,
            winnerCount: giveaway.winnerCount,
            hostId: giveaway.hostId,
            requiredRoleId: giveaway.requiredRoleId,
            entries,
        });

        await message.edit({ embeds: [embed] }).catch(() => {});
    }

    /**
     * Construye el embed del panel del giveaway.
     * @private
     */
    _buildPanelEmbed({ prize, endsAt, winnerCount, hostId, requiredRoleId, entries }) {
        const embed = EmbedUtils.createInfoEmbed(
            `🎉 ${prize}`,
            `Presiona **Participar** para entrar al sorteo.`,
        ).addFields(
            { name: '🏆 Premio', value: prize, inline: true },
            { name: '👥 Participantes', value: `${entries}`, inline: true },
            { name: '🎁 Ganadores', value: `${winnerCount}`, inline: true },
            { name: '⏰ Termina', value: `<t:${Math.floor(new Date(endsAt).getTime() / 1000)}:R>`, inline: true },
            { name: '👑 Host', value: `<@${hostId}>`, inline: true },
        );

        if (requiredRoleId) {
            embed.addFields({ name: '🎫 Requisito', value: `<@&${requiredRoleId}>`, inline: true });
        }

        return embed;
    }

    // ─────────────────────────────────────────
    // FINALIZAR
    // ─────────────────────────────────────────

    /**
     * @param {number} giveawayId
     * @param {object} [opts]
     * @param {boolean} [opts.force=false] cerrar aunque no haya participantes
     */
    async end(giveawayId, { _force = false, guildId = null } = {}) {
        const result = await ctx().finish.execute({ giveawayId, guildId });
        if (!result) return null;
        const { giveaway, winnerIds } = result;
        const participants = giveaway.entries.length;

        // Editar panel
        const channel = this.client?.guilds.cache.get(giveaway.guildId)?.channels.cache.get(giveaway.channelId);
        if (channel) {
            const message = await channel.messages.fetch(giveaway.messageId).catch(() => null);
            if (message) {
                const endedEmbed =
                    winnerIds.length > 0
                        ? EmbedUtils.createSuccessEmbed(
                              `🎉 Sorteo finalizado: ${giveaway.prize}`,
                              `**Ganador(es):** ${winnerIds.map((id) => `<@${id}>`).join(', ')}\n👥 Participaciones: **${participants}**`,
                          )
                        : EmbedUtils.createWarningEmbed(
                              `Sorteo finalizado: ${giveaway.prize}`,
                              'No hubo participantes válidos. 😢',
                          );

                await message.edit({ embeds: [endedEmbed], components: [] }).catch(() => {});
            }

            // Anuncio por separado mencionando a los ganadores
            if (winnerIds.length > 0) {
                await channel
                    .send({
                        content: `🎉 ¡Felicidades ${winnerIds.map((id) => `<@${id}>`).join(', ')}! Ganaste **${giveaway.prize}**`,
                    })
                    .catch(() => {});
            }
        }

        Logger.info(
            `[GiveawayService] Giveaway #${giveaway.id} finalizado. Ganadores: ${winnerIds.join(', ') || 'ninguno'}`,
        );
        return { giveaway, winnerIds };
    }

    // ─────────────────────────────────────────
    // REROLL
    // ─────────────────────────────────────────

    /**
     * Reroll: elige nuevos ganadores entre los participantes originales.
     * @param {number} giveawayId
     * @param {object} [opts]
     * @param {string[]} [opts.exclude=[]] userIds a excluir (ganadores previos)
     */
    async reroll(giveawayId, { exclude = [], guildId = null } = {}) {
        const result = await ctx().reroll.execute({ giveawayId, exclude, guildId });
        if (!result.success) return result;
        const { giveaway, winnerIds } = result;

        // Anunciar en el canal original
        const channel = this.client?.guilds.cache.get(giveaway.guildId)?.channels.cache.get(giveaway.channelId);
        if (channel) {
            await channel
                .send({
                    content: `🔄 **Reroll** — Nuevos ganadores de **${giveaway.prize}**: ${winnerIds.map((id) => `<@${id}>`).join(', ')}`,
                })
                .catch(() => {});
        }

        Logger.info(`[GiveawayService] Reroll del giveaway #${giveaway.id}. Nuevos ganadores: ${winnerIds.join(', ')}`);
        return result;
    }
}

export default new GiveawayService();
