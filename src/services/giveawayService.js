const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const giveawayRepository = require('../repositories/giveawayRepository');
const EmbedUtils = require('../utils/embeds');
const Logger = require('../utils/logger');

const { parseDuration } = require('../utils/durationParser');

const CHECK_INTERVAL_MS = 30 * 1000; // revisa giveaways vencidos cada 30s

// El parser de duración vive en src/utils/durationParser.js (testeable en aislamiento)

class GiveawayService {
    constructor() {
        this.interval = null;
        this.client = null;
    }

    // ─────────────────────────────────────────
    // SCHEDULER
    // ─────────────────────────────────────────

    /**
     * Inicia el scheduler que finaliza giveaways vencidos.
     * (No puede llamarse `start` porque choca con el start() de panel de abajo:
     *  en una clase, el segundo método sobrescribe al primero en silencio.)
     */
    startScheduler(client) {
        if (this.interval) return;
        this.client = client;
        this._processExpired(); // primera pasada al arrancar
        this.interval = setInterval(() => this._processExpired(), CHECK_INTERVAL_MS);
        Logger.info(`[GiveawayService] Scheduler iniciado (cada ${CHECK_INTERVAL_MS / 1000}s)`);
    }

    stop() {
        if (this.interval) {
            clearInterval(this.interval);
            this.interval = null;
            Logger.info('[GiveawayService] Scheduler detenido');
        }
    }

    async _processExpired() {
        if (!this.client) return;
        try {
            const repository = require('../repositories/giveawayRepository');
            const expired = await repository.getExpired(25);
            for (const gw of expired) {
                try {
                    await this.end(gw.id);
                } catch (err) {
                    Logger.error(`[GiveawayService] Error finalizando giveaway #${gw.id}: ${err.message}`);
                }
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
     * @param {object} opts
     * @param {import('discord.js').ChatInputCommandInteraction} opts.interaction
     * @param {string} opts.prize
     * @param {string} opts.durationStr - duración en texto ("1d 12h")
     * @param {number} opts.winnerCount
     * @param {string|null} opts.requiredRoleId
     */
    async start({ interaction, prize, durationStr, winnerCount, requiredRoleId }) {
        const seconds = parseDuration(durationStr);
        if (!seconds)
            return interaction.reply({
                embeds: [EmbedUtils.createErrorEmbed(
                    'Duración inválida',
                    'Formatos válidos: `90m`, `2h`, `1d 12h`, `1w`. Unidades: s/m/h/d/w (segundos, minutos, horas, días, semanas).'
                )],
                flags: 64,
            });

        if (seconds < 10 || seconds > 30 * 86400)
            return interaction.reply({
                embeds: [EmbedUtils.createErrorEmbed('Duración fuera de rango', 'Entre **10 segundos** y **30 días**.')],
                flags: 64,
            });

        await interaction.deferReply();

        const channel = interaction.options.getChannel('canal') ?? interaction.channel;
        const endsAt = new Date(Date.now() + seconds * 1000);

        // Crear registro primero para tener el ID
        const giveaway = await giveawayRepository.createGiveaway({
            guildId: interaction.guildId,
            channelId: channel.id,
            messageId: `pending-${Date.now()}`, // temporal, se actualiza tras publicar
            prize,
            winnerCount,
            hostId: interaction.user.id,
            requiredRoleId: requiredRoleId ?? null,
            endsAt,
        });

        const embed = this._buildPanelEmbed({
            prize,
            endsAt,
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
                .setStyle(ButtonStyle.Primary)
        );

        const panelMessage = await channel.send({
            content: requiredRoleId ? `<@&${requiredRoleId}> ¡Nuevo sorteo!` : '🎉 ¡Nuevo sorteo!',
            embeds: [embed],
            components: [row],
        });

        // Guardar el messageId real
        await this._setMessageId(giveaway.id, panelMessage.id);

        await interaction.editReply({
            embeds: [EmbedUtils.createSuccessEmbed(
                'Giveaway iniciado',
                `🎉 Sorteo de **${prize}** publicado en ${channel}.\nTermina <t:${Math.floor(endsAt.getTime() / 1000)}:R>.`
            )],
        });

        Logger.info(`[GiveawayService] Giveaway #${giveaway.id} iniciado por ${interaction.user.tag} en ${interaction.guild.name}`);
        return giveaway;
    }

    /**
     * @private
     */
    async _setMessageId(giveawayId, messageId) {
        const db = require('../database');
        await db.getPrisma().giveaway.update({
            where: { id: giveawayId },
            data: { messageId },
        });
    }

    // ─────────────────────────────────────────
    // PARTICIPAR
    // ─────────────────────────────────────────

    /**
     * Procesa el botón de participación (customId: giveaway_join_<id>).
     */
    async handleJoin(interaction) {
        const giveawayId = parseInt(interaction.customId.split('_')[2], 10);
        const giveaway = await giveawayRepository.getById(giveawayId);

        if (!giveaway || giveaway.ended)
            return interaction.reply({
                embeds: [EmbedUtils.createWarningEmbed('Sorteo finalizado', 'Este giveaway ya terminó.')],
                flags: 64,
            });

        // Requisito de rol
        if (giveaway.requiredRoleId) {
            const member = interaction.member;
            const hasRole = member?.roles?.cache?.has(giveaway.requiredRoleId);
            if (!hasRole)
                return interaction.reply({
                    embeds: [EmbedUtils.createErrorEmbed(
                        'Requisito',
                        `Necesitas el rol <@&${giveaway.requiredRoleId}> para participar.`
                    )],
                    flags: 64,
                });
        }

        const added = await giveawayRepository.addEntry(giveaway.id, interaction.user.id);

        if (!added)
            return interaction.reply({
                embeds: [EmbedUtils.createWarningEmbed('Ya participas', `Ya estás participando en el sorteo de **${giveaway.prize}**.`)],
                flags: 64,
            });

        const entries = await giveawayRepository.countEntries(giveaway.id);

        await interaction.reply({
            embeds: [EmbedUtils.createSuccessEmbed(
                '¡Participación registrada!',
                `🎉 Estás participando en el sorteo de **${giveaway.prize}**.\n👥 Participantes: **${entries}**`
            )],
            flags: 64,
        });

        // Actualizar contador en el panel (sin bloquear la respuesta)
        this._updatePanelCount(giveaway, entries).catch(() => {});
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
            `Presiona **Participar** para entrar al sorteo.`
        )
            .addFields(
                { name: '🏆 Premio',        value: prize,                                            inline: true },
                { name: '👥 Participantes', value: `${entries}`,                                     inline: true },
                { name: '🎁 Ganadores',     value: `${winnerCount}`,                                 inline: true },
                { name: '⏰ Termina',       value: `<t:${Math.floor(new Date(endsAt).getTime() / 1000)}:R>`, inline: true },
                { name: '👑 Host',          value: `<@${hostId}>`,                                   inline: true },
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
     * Finaliza un giveaway: elige ganadores, edita el panel y anuncia.
     * @param {number} giveawayId
     * @param {object} [opts]
     * @param {boolean} [opts.force=false] cerrar aunque no haya participantes
     */
    async end(giveawayId, { _force = false, guildId = null } = {}) {
        const giveaway = await giveawayRepository.getById(giveawayId, guildId);
        if (!giveaway || giveaway.ended) return null;

        const participants = giveaway.entries.map(e => e.userId);
        const winnerIds = this._pickWinners(participants, giveaway.winnerCount);

        await giveawayRepository.finishGiveaway(giveaway.id, winnerIds);

        // Editar panel
        const channel = this.client?.guilds.cache.get(giveaway.guildId)?.channels.cache.get(giveaway.channelId);
        if (channel) {
            const message = await channel.messages.fetch(giveaway.messageId).catch(() => null);
            if (message) {
                const endedEmbed = winnerIds.length > 0
                    ? EmbedUtils.createSuccessEmbed(
                        `🎉 Sorteo finalizado: ${giveaway.prize}`,
                        `**Ganador(es):** ${winnerIds.map(id => `<@${id}>`).join(', ')}\n👥 Participaciones: **${participants.length}**`
                    )
                    : EmbedUtils.createWarningEmbed(
                        `Sorteo finalizado: ${giveaway.prize}`,
                        'No hubo participantes válidos. 😢'
                    );

                await message.edit({ embeds: [endedEmbed], components: [] }).catch(() => {});
            }

            // Anuncio por separado mencionando a los ganadores
            if (winnerIds.length > 0) {
                await channel.send({
                    content: `🎉 ¡Felicidades ${winnerIds.map(id => `<@${id}>`).join(', ')}! Ganaste **${giveaway.prize}**`,
                }).catch(() => {});
            }
        }

        Logger.info(`[GiveawayService] Giveaway #${giveaway.id} finalizado. Ganadores: ${winnerIds.join(', ') || 'ninguno'}`);
        return { giveaway, winnerIds };
    }

    /**
     * Elige ganadores únicos al azar.
     * @private
     * @param {string[]} participants
     * @param {number} count
     * @returns {string[]}
     */
    _pickWinners(participants, count) {
        const pool = [...new Set(participants)];
        const winners = [];
        while (winners.length < count && pool.length > 0) {
            const index = Math.floor(Math.random() * pool.length);
            winners.push(pool.splice(index, 1)[0]);
        }
        return winners;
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
        const giveaway = await giveawayRepository.getById(giveawayId, guildId);
        if (!giveaway) return { success: false, reason: 'not_found' };
        if (!giveaway.ended) return { success: false, reason: 'not_ended' };

        const participants = giveaway.entries
            .map(e => e.userId)
            .filter(id => !exclude.includes(id));

        if (participants.length === 0)
            return { success: false, reason: 'no_participants' };

        const winnerIds = this._pickWinners(participants, giveaway.winnerCount);
        await giveawayRepository.setWinners(giveaway.id, winnerIds);

        // Anunciar en el canal original
        const channel = this.client?.guilds.cache.get(giveaway.guildId)?.channels.cache.get(giveaway.channelId);
        if (channel) {
            await channel.send({
                content: `🔄 **Reroll** — Nuevos ganadores de **${giveaway.prize}**: ${winnerIds.map(id => `<@${id}>`).join(', ')}`,
            }).catch(() => {});
        }

        Logger.info(`[GiveawayService] Reroll del giveaway #${giveaway.id}. Nuevos ganadores: ${winnerIds.join(', ')}`);
        return { success: true, giveaway, winnerIds };
    }
}

module.exports = new GiveawayService();
