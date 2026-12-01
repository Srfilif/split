/**
 * Fachada de sugerencias: conserva la API legacy delegando en los casos
 * de uso de @split/core. El I/O de Discord (paneles, votos, logs) queda aquí.
 */
import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    PermissionFlagsBits,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
} from 'discord.js';
import { canReviewSuggestion, createSuggestionsModule, suggestionStatusLabel } from '@split/core';
import db from '../database/index.js';
import EmbedUtils from '../utils/embeds.js';
import Logger from '../utils/logger.js';

const EMOJIS = {
    up: '👍',
    down: '👎',
};

let ctxMod: ReturnType<typeof createSuggestionsModule> | null = null;

function ctx() {
    if (!ctxMod) ctxMod = createSuggestionsModule({ prisma: db.getPrisma() });
    return ctxMod;
}

class SuggestionService {
    // ─────────────────────────────────────────
    // SETTINGS Y LISTADOS (para /suggestions)
    // ─────────────────────────────────────────

    async getSettings(guildId) {
        return ctx().settings.getSettings(guildId);
    }

    async updateSettings(guildId, data) {
        return ctx().settings.updateSettings(guildId, data);
    }

    async listByStatus(guildId, status, limit = 10) {
        return ctx().finder.listByStatus(guildId, status, limit);
    }

    async countByStatus(guildId) {
        return ctx().settings.countByStatus(guildId);
    }

    // ─────────────────────────────────────────
    // ENVÍO
    // ─────────────────────────────────────────
    /**
     * Procesa el modal de nueva sugerencia (customId: suggest_modal).
     */
    async handleSubmitModal(interaction) {
        const result = await ctx().submit.execute({
            guildId: interaction.guildId,
            userId: interaction.user.id,
            contentRaw: interaction.fields.getTextInputValue('suggest_content'),
        });

        if (!result.submitted) {
            if (result.error === 'DISABLED')
                return this._ephemeral(interaction, 'El sistema de sugerencias está desactivado.');
            if (result.error === 'NO_CHANNEL')
                return this._ephemeral(interaction, 'El staff no configuró el canal de sugerencias.');
            return this._ephemeral(interaction, 'La sugerencia debe tener al menos 10 caracteres.');
        }

        const { suggestion, autoApprove, channelId } = result;
        const channel = interaction.guild.channels.cache.get(channelId);
        if (!channel?.isTextBased()) return this._ephemeral(interaction, 'El canal de sugerencias ya no existe.');

        await interaction.deferReply({ flags: 64 });

        const embed = this._buildEmbed(suggestion, interaction.member);

        // Si auto-aprueba, va directo con botones de voto; si no, panel de revisión para el staff
        const row = autoApprove ? this._voteButtons(suggestion.id) : this._reviewButtons(suggestion.id);

        const panelMessage = await channel
            .send({
                embeds: [embed],
                components: [row],
            })
            .catch((err) => {
                Logger.error(`[SuggestionService] Error publicando sugerencia: ${err.message}`);
                return null;
            });

        if (!panelMessage)
            return interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No pude publicar la sugerencia. Contacta al staff.')],
            });

        await ctx().setMessage.execute({ id: suggestion.id, messageId: panelMessage.id });

        await interaction.editReply({
            embeds: [
                EmbedUtils.createSuccessEmbed(
                    'Sugerencia enviada',
                    `Tu sugerencia **#${suggestion.number}** fue ${autoApprove ? 'publicada' : 'enviada al staff para revisión'}.`,
                ),
            ],
        });

        Logger.info(
            `[SuggestionService] Sugerencia #${suggestion.number} enviada por ${interaction.user.tag} en ${interaction.guild.name}`,
        );
        return { ...suggestion, messageId: panelMessage.id };
    }

    // ─────────────────────────────────────────
    // BOTONES
    // ─────────────────────────────────────────

    /**
     * Botones de revisión del staff: sug_approve_<id> / sug_reject_<id>
     */
    _reviewButtons(id) {
        return new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`sug_approve_${id}`)
                .setLabel('Aprobar')
                .setEmoji('✅')
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId(`sug_reject_${id}`)
                .setLabel('Rechazar')
                .setEmoji('❌')
                .setStyle(ButtonStyle.Danger),
        );
    }

    /**
     * Botones de voto público: sug_up_<id> / sug_down_<id>
     */
    _voteButtons(id) {
        return new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`sug_up_${id}`)
                .setLabel('A favor')
                .setEmoji(EMOJIS.up)
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId(`sug_down_${id}`)
                .setLabel('En contra')
                .setEmoji(EMOJIS.down)
                .setStyle(ButtonStyle.Danger),
        );
    }

    // ─────────────────────────────────────────
    // EMBEDS
    // ─────────────────────────────────────────

    _buildEmbed(suggestion, member) {
        const user = member?.user;
        return EmbedUtils.createInfoEmbed(`💡 Sugerencia #${suggestion.number}`, suggestion.content.slice(0, 4000))
            .setAuthor({
                name: user ? `${user.tag}` : 'Usuario desconocido',
                iconURL: user?.displayAvatarURL?.({ size: 128 }),
            })
            .addFields(
                { name: '📌 Estado', value: this._statusLabel(suggestion.status), inline: true },
                { name: '👤 Autor', value: `<@${suggestion.userId}>`, inline: true },
            );
    }

    _statusLabel(status) {
        return suggestionStatusLabel(status);
    }

    // ─────────────────────────────────────────
    // INTERACCIONES
    // ─────────────────────────────────────────

    /**
     * ¿El miembro puede revisar sugerencias? (ManageGuild, rol staff o owner config)
     */
    async _canReview(member, guildId) {
        if (!member) return false;
        if (member.permissions.has(PermissionFlagsBits.ManageGuild)) return true;

        const settings = await ctx().settings.getSettings(guildId);
        return canReviewSuggestion({
            hasManageGuild: false,
            staffRoleId: settings.staffRoleId,
            memberRoleIds: [...member.roles.cache.keys()],
        });
    }

    async handleApprove(interaction) {
        const id = parseInt(interaction.customId.split('_')[2], 10);
        const result = await ctx().review.execute({
            id,
            reviewerId: interaction.user.id,
            approved: true,
            canReview: await this._canReview(interaction.member, interaction.guildId),
        });

        if (!result.reviewed) {
            if (result.error === 'ALREADY_REVIEWED')
                return this._ephemeral(interaction, 'Esta sugerencia ya fue revisada.');
            return this._ephemeral(interaction, 'No tienes permisos para revisar sugerencias.');
        }

        const updated = result.suggestion;

        await interaction.update({
            embeds: [this._buildEmbed(updated, null)],
            components: [this._voteButtons(updated.id)],
        });

        await this._logResult(updated, interaction.guild, interaction.user, 'aprobada');

        Logger.info(`[SuggestionService] Sugerencia #${updated.number} aprobada por ${interaction.user.tag}`);
    }

    /**
     * Rechazo con modal para capturar la razón (customId: sug_reject_<id> abre sug_reject_modal_<id>).
     */
    async showRejectModal(interaction) {
        const id = parseInt(interaction.customId.split('_')[2], 10);
        const suggestion = await ctx().finder.getById(id);

        if (!suggestion) return this._ephemeral(interaction, 'Esta sugerencia ya fue revisada.');

        if (!(await this._canReview(interaction.member, interaction.guildId)))
            return this._ephemeral(interaction, 'No tienes permisos para revisar sugerencias.');

        const modal = new ModalBuilder()
            .setCustomId(`sug_reject_modal_${id}`)
            .setTitle('Rechazar sugerencia')
            .addComponents(
                new ActionRowBuilder<TextInputBuilder>().addComponents(
                    new TextInputBuilder()
                        .setCustomId('reject_reason')
                        .setLabel('Razón del rechazo (opcional)')
                        .setStyle(TextInputStyle.Paragraph)
                        .setRequired(false)
                        .setMaxLength(500),
                ),
            );

        await interaction.showModal(modal);
    }

    async handleRejectModal(interaction) {
        const id = parseInt(interaction.customId.replace('sug_reject_modal_', ''), 10);
        const reason = interaction.fields.getTextInputValue('reject_reason')?.trim() || null;
        const result = await ctx().review.execute({
            id,
            reviewerId: interaction.user.id,
            approved: false,
            reason,
            canReview: await this._canReview(interaction.member, interaction.guildId),
        });

        if (!result.reviewed) {
            if (result.error === 'ALREADY_REVIEWED')
                return this._ephemeral(interaction, 'Esta sugerencia ya fue revisada.');
            return this._ephemeral(interaction, 'No tienes permisos para revisar sugerencias.');
        }

        const updated = result.suggestion;

        await interaction.update({
            embeds: [this._buildEmbed(updated, null)],
            components: [],
        });

        await this._logResult(updated, interaction.guild, interaction.user, 'rechazada');

        Logger.info(`[SuggestionService] Sugerencia #${updated.number} rechazada por ${interaction.user.tag}`);
    }

    /**
     * Voto a favor o en contra (persistente, 1 por usuario, cambiable).
     */
    async handleVote(interaction, direction) {
        const id = parseInt(interaction.customId.split('_')[2], 10);
        const result = await ctx().vote.execute({
            id,
            userId: interaction.user.id,
            up: direction === 'up',
        });

        if (!result.voted) {
            return this._ephemeral(interaction, 'Esta sugerencia no acepta votos en este momento.');
        }

        if (!result.changed) {
            return interaction.reply({
                content: '🤔 Ya habías votado eso mismo. Usa el otro botón para cambiar tu voto.',
                flags: 64,
            });
        }

        await this._updatePanelWithVotes(result.suggestion, interaction.guild, result.counts);

        const msg = result.flipped
            ? `🔄 Voto cambiado a **${direction === 'up' ? 'a favor' : 'en contra'}**.`
            : `${direction === 'up' ? EMOJIS.up : EMOJIS.down} Voto registrado. ¡Gracias!`;

        await interaction.reply({ content: msg, flags: 64 });
        Logger.debug(
            `[SuggestionService] Voto ${direction} en sugerencia #${result.suggestion.number} por ${interaction.user.tag}`,
        );
    }

    /**
     * Actualiza los contadores de votos en el embed del panel.
     * @private
     */
    async _updatePanelWithVotes(suggestion, guild, counts) {
        try {
            if (!suggestion.messageId) return;

            const settings = await ctx().settings.getSettings(suggestion.guildId);
            const channel = guild.channels.cache.get(settings.channelId);
            const message = await channel?.messages.fetch(suggestion.messageId).catch(() => null);
            if (!message) return;

            const embed = this._buildEmbed(suggestion, null).addFields(
                { name: `${EMOJIS.up} A favor`, value: `**${counts.up}**`, inline: true },
                { name: `${EMOJIS.down} En contra`, value: `**${counts.down}**`, inline: true },
            );

            await message.edit({ embeds: [embed] });
        } catch (err) {
            Logger.warn(`[SuggestionService] No se pudo actualizar votos: ${err.message}`);
        }
    }

    /**
     * Log del resultado en el canal de logs (si está configurado).
     * @private
     */
    async _logResult(suggestion, guild, reviewer, action) {
        try {
            const settings = await ctx().settings.getSettings(suggestion.guildId);
            if (!settings.logChannelId) return;

            const logChannel = guild.channels.cache.get(settings.logChannelId);
            if (!logChannel?.isTextBased()) return;

            const embed = EmbedUtils.createInfoEmbed(
                `Sugerencia #${suggestion.number} ${action}`,
                suggestion.content.slice(0, 1000),
            ).addFields(
                { name: '👤 Autor', value: `<@${suggestion.userId}>`, inline: true },
                { name: '🛡️ Revisor', value: `${reviewer}`, inline: true },
                ...(suggestion.reviewNote ? [{ name: '📝 Nota', value: suggestion.reviewNote }] : []),
            );

            await logChannel.send({ embeds: [embed] });
        } catch (err) {
            Logger.warn(`[SuggestionService] No se pudo loggear resultado: ${err.message}`);
        }
    }

    /**
     * Respuesta efímera de error.
     * @private
     */
    async _ephemeral(interaction, message) {
        return interaction
            .reply({
                embeds: [EmbedUtils.createErrorEmbed('Acción denegada', message)],
                flags: 64,
            })
            .catch(() => {});
    }
}

export default new SuggestionService();
