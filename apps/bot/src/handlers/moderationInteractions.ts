/**
 * handlers/moderationInteractions.js
 *
 * Maneja los botones y select menus de:
 *  - /audit   (paginación + filtro rápido de acción)
 *  - /modlog  (paginación + refresh)
 *  - /cases   (paginación + filtro rápido de acción)
 *
 * Registrarlo en tu interactionCreate event:
 *   const moderationInteractions = require('./handlers/moderationInteractions');
 *   if (interaction.isButton() || interaction.isStringSelectMenu()) {
 *       await moderationInteractions.handle(interaction);
 *   }
 */

import Logger from '../utils/logger.js';
import EmbedUtils from '../utils/embeds.js';

// Importamos los render helpers exportados de cada comando
import { _renderAuditPage } from '../commands/moderation/audit.js';
import { _renderModlog } from '../commands/moderation/modlog.js';
import { _renderCases } from '../commands/moderation/cases.js';

export default {
    /**
     * Punto de entrada del handler.
     * @param {import('discord.js').Interaction} interaction
     */
    async handle(interaction) {
        const id = interaction.customId;

        // ── AUDIT ─────────────────────────────────────────────────────────
        if (id.startsWith('audit_')) {
            return _handleAudit(interaction, id);
        }

        // ── MODLOG ────────────────────────────────────────────────────────
        if (id.startsWith('modlog_')) {
            return _handleModlog(interaction, id);
        }

        // ── CASES ─────────────────────────────────────────────────────────
        if (id.startsWith('cases_')) {
            return _handleCases(interaction, id);
        }
    },
};

// ─────────────────────────────────────────────────────────────────────────────
// AUDIT handlers
// ─────────────────────────────────────────────────────────────────────────────

async function _handleAudit(interaction, id) {
    try {
        // audit_prev_<page> | audit_next_<page> | audit_first_<page> | audit_last_<totalPages>
        if (interaction.isButton()) {
            const parts = id.split('_'); // ['audit', 'prev'|'next'|'first'|'last', currentPage]
            const dir = parts[1];
            const current = parseInt(parts[2], 10);
            let newPage = current;

            if (dir === 'prev') newPage = Math.max(1, current - 1);
            if (dir === 'next') newPage = current + 1;
            if (dir === 'first') newPage = 1;
            if (dir === 'last') newPage = parseInt(parts[2], 10); // last_<totalPages>

            await _renderAuditPage(
                interaction,
                {
                    action: null,
                    moderator: null,
                    targetUser: null,
                    source: null,
                    page: newPage,
                },
                true,
            );
        }

        // audit_filter_action → StringSelectMenu
        if (interaction.isStringSelectMenu() && id === 'audit_filter_action') {
            const selected = interaction.values[0];
            await _renderAuditPage(
                interaction,
                {
                    action: selected === 'ALL' ? null : selected,
                    moderator: null,
                    targetUser: null,
                    source: null,
                    page: 1,
                },
                true,
            );
        }
    } catch (err) {
        Logger.error(`[moderationInteractions/audit] ${err.message}`);
        await interaction
            .reply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo actualizar la auditoría.')],
                flags: 64,
            })
            .catch(() => {});
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// MODLOG handlers
// ─────────────────────────────────────────────────────────────────────────────

async function _handleModlog(interaction, id) {
    if (!interaction.isButton()) return;

    try {
        // modlog_refresh → recarga con los parámetros por defecto
        if (id === 'modlog_refresh') {
            await _renderModlog(
                interaction,
                {
                    limit: 10,
                    periodo: null,
                    soloStaff: false,
                    page: 1,
                },
                true,
            );
            return;
        }

        // modlog_prev_<page> | modlog_next_<page>
        const parts = id.split('_');
        const dir = parts[1];
        const current = parseInt(parts[2], 10);
        const newPage = dir === 'prev' ? Math.max(1, current - 1) : current + 1;

        await _renderModlog(
            interaction,
            {
                limit: 10,
                periodo: null,
                soloStaff: false,
                page: newPage,
            },
            true,
        );
    } catch (err) {
        Logger.error(`[moderationInteractions/modlog] ${err.message}`);
        await interaction
            .reply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo actualizar el modlog.')],
                flags: 64,
            })
            .catch(() => {});
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// CASES handlers
// ─────────────────────────────────────────────────────────────────────────────

async function _handleCases(interaction, id) {
    try {
        // cases_filter_<userId> → StringSelectMenu
        if (interaction.isStringSelectMenu() && id.startsWith('cases_filter_')) {
            const userId = id.replace('cases_filter_', '');
            const filtro = interaction.values[0];
            const target = await interaction.client.users.fetch(userId).catch(() => null);

            if (!target) {
                return interaction.reply({
                    embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo obtener el usuario.')],
                    flags: 64,
                });
            }

            await _renderCases(interaction, { targetUser: target, filtro, page: 1 }, true);
            return;
        }

        // cases_prev_<userId>_<page>_<filtro> | cases_next_<userId>_<page>_<filtro>
        if (interaction.isButton()) {
            // cases_page_N_of_M → indicador de página, disabled, nada que hacer
            if (id.startsWith('cases_page_')) return;

            // cases_prev_<userId>_<page>_<filtro>
            // cases_next_<userId>_<page>_<filtro>
            const parts = id.split('_');
            // ['cases', 'prev'|'next', userId, page, filtro]
            const dir = parts[1];
            const userId = parts[2];
            const current = parseInt(parts[3], 10);
            const filtro = parts[4] ?? 'ALL';
            const newPage = dir === 'prev' ? Math.max(1, current - 1) : current + 1;

            const target = await interaction.client.users.fetch(userId).catch(() => null);
            if (!target) return;

            await _renderCases(
                interaction,
                {
                    targetUser: target,
                    filtro,
                    page: newPage,
                },
                true,
            );
        }
    } catch (err) {
        Logger.error(`[moderationInteractions/cases] ${err.message}`);
        await interaction
            .reply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo actualizar el historial de casos.')],
                flags: 64,
            })
            .catch(() => {});
    }
}
