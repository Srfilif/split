import { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } from 'discord.js';
import ticketService from '../services/ticketService.js';
import Logger from '../utils/logger.js';
import EmbedUtils from '../utils/embeds.js';

export default {
    /**
     * Punto de entrada para interacciones del sistema de tickets.
     * @param {import('discord.js').Interaction} interaction
     * @returns {Promise<boolean>} true si la interacción era de tickets y fue manejada
     */
    async handle(interaction) {
        if (interaction.isButton()) {
            switch (interaction.customId) {
                case 'ticket_create':
                    return await _showCreateModal(interaction);
                case 'ticket_claim':
                    return await _safe(interaction, () => ticketService.handleClaim(interaction));
                case 'ticket_close_modal':
                    return await _showCloseModal(interaction);
            }
        }

        if (interaction.isModalSubmit()) {
            switch (interaction.customId) {
                case 'ticket_create_modal':
                    return await _safeModal(interaction, () => ticketService.handleCreateModal(interaction));
                case 'ticket_close_modal':
                    return await _safeModal(interaction, () => ticketService.handleCloseModal(interaction));
            }
        }

        return false;
    },
};

// ─────────────────────────────────────────────
// Modals
// ─────────────────────────────────────────────

async function _showCreateModal(interaction) {
    const reasonInput = new TextInputBuilder()
        .setCustomId('ticket_reason_input')
        .setLabel('¿Cuál es el motivo de tu ticket?')
        .setPlaceholder('Describe tu problema o consulta con detalle...')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setMaxLength(1000);

    const modal = new ModalBuilder()
        .setCustomId('ticket_create_modal')
        .setTitle('🎫 Abrir ticket')
        .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(reasonInput));

    await interaction.showModal(modal);
    return true;
}

async function _showCloseModal(interaction) {
    const reasonInput = new TextInputBuilder()
        .setCustomId('ticket_close_reason')
        .setLabel('Razón del cierre')
        .setPlaceholder('Ej.: Problema resuelto')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(false)
        .setMaxLength(500);

    const modal = new ModalBuilder()
        .setCustomId('ticket_close_modal')
        .setTitle('🔒 Cerrar ticket')
        .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(reasonInput));

    await interaction.showModal(modal);
    return true;
}

// ─────────────────────────────────────────────
// Wrappers de errores
// ─────────────────────────────────────────────

async function _safe(interaction, fn) {
    try {
        await fn();
        return true;
    } catch (err) {
        Logger.error(`[ticketInteractions] ${err.message}`);
        await interaction
            .reply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'Ocurrió un error procesando la acción del ticket.')],
                flags: 64,
            })
            .catch(() => {});
        return true;
    }
}

async function _safeModal(interaction, fn) {
    try {
        await fn();
        return true;
    } catch (err) {
        Logger.error(`[ticketInteractions/modal] ${err.message}`);
        await interaction
            .followUp({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'Ocurrió un error procesando el ticket.')],
                flags: 64,
            })
            .catch(() => {});
        return true;
    }
}
