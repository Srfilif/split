import { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } from 'discord.js';
import ticketService from '../services/ticketService.js';
import ticketPanelService from '../services/ticketPanelService.js';
import Logger from '../utils/logger.js';
import EmbedUtils from '../utils/embeds.js';

export default {
    /**
     * Punto de entrada para interacciones del sistema de tickets.
     * @param {import('discord.js').Interaction} interaction
     * @returns {Promise<boolean>} true si la interacción era de tickets y fue manejada
     */
    async handle(interaction) {
        if (typeof interaction.customId === 'string' && interaction.customId.startsWith('tkt:')) {
            return await _handlePanels(interaction);
        }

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
// Paneles (tkt:*)
// ─────────────────────────────────────────────

async function _handlePanels(interaction) {
    const [, action, a, b] = interaction.customId.split(':');
    const run = (fn: () => Promise<unknown>) =>
        interaction.isModalSubmit() ? _safeModal(interaction, fn) : _safe(interaction, fn);

    if (interaction.isButton()) {
        switch (action) {
            case 'open':
                return await run(() => ticketPanelService.handleOpenButton(interaction, Number(a), Number(b ?? 0)));
            case 'claim':
                return await run(() => ticketPanelService.handleClaim(interaction));
            case 'close':
                if (a === 'yes' || a === 'no')
                    return await run(() => ticketPanelService.handleCloseConfirm(interaction, a === 'yes'));
                return await run(() => ticketPanelService.handleCloseButton(interaction));
            case 'reopen':
                return await run(() => ticketPanelService.handleReopen(interaction));
            case 'delete':
                return await run(() => ticketPanelService.handleDelete(interaction));
        }
    }
    if (interaction.isModalSubmit()) {
        if (action === 'modal') return await run(() => ticketPanelService.handleOpenModal(interaction, Number(a)));
        if (action === 'closemodal') return await run(() => ticketPanelService.handleCloseModal(interaction));
    }
    return false;
}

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
