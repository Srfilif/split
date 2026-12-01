import type { Message } from 'discord.js';
/**
 * Fachada de tickets: conserva la API legacy delegando en los casos
 * de uso de @split/core. El I/O de Discord queda aquí.
 */
import { AttachmentBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { createTicketsModule, isTicketStaff, renderTranscriptHtml, transcriptFilename } from '@split/core';
import db from '../database/index.js';
import EmbedUtils from '../utils/embeds.js';
import Logger from '../utils/logger.js';

let ctxMod: any = null;

function ctx() {
    if (!ctxMod) ctxMod = createTicketsModule({ prisma: db.getPrisma() });
    return ctxMod;
}

class TicketService {
    // ─────────────────────────────────────────
    // SETTINGS Y LISTADOS (para /ticket)
    // ─────────────────────────────────────────

    async getSettings(guildId) {
        return ctx().settings.getSettings(guildId);
    }

    async updateSettings(guildId, data) {
        return ctx().settings.updateSettings(guildId, data);
    }

    async listOpen(guildId) {
        return ctx().finder.getOpenTickets(guildId);
    }

    // ─────────────────────────────────────────
    // PANEL
    // ─────────────────────────────────────────

    /**
     * Publica (o vuelve a publicar) el panel de tickets en un canal.
     */
    async postPanel(channel, settings) {
        const embed = EmbedUtils.createInfoEmbed(settings.panelTitle, settings.panelDescription);

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('ticket_create')
                .setLabel(settings.buttonText)
                .setEmoji('🎫')
                .setStyle(ButtonStyle.Primary),
        );

        await channel.send({ embeds: [embed], components: [row] });
        Logger.info(`[TicketService] Panel publicado en #${channel.name} (${channel.guild.name})`);
    }

    // ─────────────────────────────────────────
    // CREAR TICKET
    // ─────────────────────────────────────────

    /**
     * Procesa el modal de creación (customId: ticket_create_modal).
     */
    async handleCreateModal(interaction) {
        const prepared = await ctx().prepareTicket.execute({
            guildId: interaction.guildId,
            userId: interaction.user.id,
            username: interaction.user.username,
            reasonRaw: interaction.fields.getTextInputValue('ticket_reason_input'),
        });

        if (!prepared.ready) {
            if (prepared.error === 'DISABLED') {
                return this._ephemeral(interaction, 'El sistema de tickets está desactivado.');
            }
            return this._ephemeral(interaction, `Ya tienes un ticket abierto: <#${prepared.channelId}>`);
        }

        await interaction.deferReply({ flags: 64 });

        const { ticketNumber, channelName, reason, settings } = prepared;

        const category = settings.categoryId
            ? (interaction.guild.channels.cache.get(settings.categoryId) ?? null)
            : null;

        const overwrites = [
            {
                id: interaction.guild.roles.everyone,
                deny: [PermissionFlagsBits.ViewChannel],
            },
            {
                id: interaction.user.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory,
                    PermissionFlagsBits.AttachFiles,
                    PermissionFlagsBits.EmbedLinks,
                ],
            },
            {
                id: interaction.guild.members.me.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory,
                    PermissionFlagsBits.ManageChannels,
                    PermissionFlagsBits.ManageMessages,
                ],
            },
        ];

        if (settings.supportRoleId) {
            overwrites.push({
                id: settings.supportRoleId,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory,
                    PermissionFlagsBits.AttachFiles,
                    PermissionFlagsBits.EmbedLinks,
                    PermissionFlagsBits.ManageMessages,
                ],
            });
        }

        let channel;
        try {
            channel = await interaction.guild.channels.create({
                name: channelName,
                type: 0, // GuildText
                parent: category?.id ?? undefined,
                permissionOverwrites: overwrites,
                reason: `Ticket #${ticketNumber} — ${interaction.user.tag}`,
            });
        } catch (err) {
            Logger.error(`[TicketService] Error creando canal: ${err.message}`);
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed(
                        'Error',
                        'No pude crear el canal del ticket. Revisa mis permisos y la categoría configurada.',
                    ),
                ],
            });
        }

        const ticket = await ctx().createRecord.execute({
            guildId: interaction.guildId,
            ticketNumber,
            channelId: channel.id,
            userId: interaction.user.id,
            reason,
        });

        // Mensaje inicial dentro del ticket
        const embed = EmbedUtils.createInfoEmbed(
            `🎫 Ticket #${ticketNumber}`,
            `Soporte para ${interaction.user}\n**Motivo:** ${reason}`,
        )
            .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true, size: 128 }))
            .addFields(
                { name: '👤 Usuario', value: `${interaction.user.tag} (${interaction.user.id})`, inline: true },
                { name: '📅 Abierto', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true },
            );

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('ticket_claim')
                .setLabel('Reclamar')
                .setEmoji('✋')
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId('ticket_close_modal')
                .setLabel('Cerrar')
                .setEmoji('🔒')
                .setStyle(ButtonStyle.Danger),
        );

        await channel.send({
            content: settings.supportRoleId
                ? `<@&${settings.supportRoleId}> ${interaction.user}`
                : `${interaction.user}`,
            embeds: [embed],
            components: [row],
        });

        await interaction.editReply({
            embeds: [EmbedUtils.createSuccessEmbed('Ticket creado', `Tu ticket es ${channel}`)],
        });

        Logger.info(
            `[TicketService] Ticket #${ticketNumber} creado por ${interaction.user.tag} en ${interaction.guild.name}`,
        );
        return ticket;
    }

    // ─────────────────────────────────────────
    // CLAIM
    // ─────────────────────────────────────────

    /**
     * Procesa el botón de reclamar (customId: ticket_claim).
     */
    async handleClaim(interaction) {
        const result = await ctx().claim.execute({
            channelId: interaction.channelId,
            userId: interaction.user.id,
            isStaff: await this._isStaff(interaction.member, interaction.guildId),
        });

        if (!result.claimed) {
            if (result.error === 'CLOSED') return this._ephemeral(interaction, 'Este ticket ya está cerrado.');
            if (result.error === 'NOT_STAFF')
                return this._ephemeral(interaction, 'Solo el staff puede reclamar tickets.');
            return this._ephemeral(interaction, 'Ya reclamaste este ticket.');
        }

        const embed = EmbedUtils.createSuccessEmbed(
            'Ticket reclamado',
            `✋ ${interaction.user} ahora está a cargo de este ticket.`,
        ).addFields(
            { name: '👤 Creado por', value: `<@${result.ticket.userId}>`, inline: true },
            { name: '⏱️ Reclamado', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true },
        );

        await interaction.reply({ embeds: [embed] });
        Logger.info(`[TicketService] Ticket #${result.ticket.ticketNumber} reclamado por ${interaction.user.tag}`);
    }

    // ─────────────────────────────────────────
    // CLOSE
    // ─────────────────────────────────────────

    /**
     * Procesa el modal de cierre (customId: ticket_close_modal).
     */
    async handleCloseModal(interaction) {
        const closeReason =
            interaction.fields.getTextInputValue('ticket_close_reason')?.trim() || 'Sin razón especificada';
        const result = await ctx().close.execute({
            channelId: interaction.channelId,
            closerUserId: interaction.user.id,
            reason: closeReason,
            isStaff: await this._isStaff(interaction.member, interaction.guildId),
        });

        if (!result.closed) {
            if (result.error === 'CLOSED') return this._ephemeral(interaction, 'Este ticket ya está cerrado.');
            return this._ephemeral(interaction, 'Solo el creador del ticket o el staff pueden cerrarlo.');
        }

        const { ticket, settings } = result;

        await interaction.reply({
            embeds: [
                EmbedUtils.createWarningEmbed(
                    'Cerrando ticket...',
                    '🔒 Generando transcript y cerrando. El canal se eliminará en unos segundos.',
                ),
            ],
        });

        // 1. Transcript (el caso de uso ya marcó cerrado; se publica igual)
        let transcriptFile: AttachmentBuilder | null = null;
        try {
            const html = await this._buildTranscript(interaction.channel, ticket, closeReason);
            transcriptFile = new AttachmentBuilder(Buffer.from(html, 'utf-8'), {
                name: transcriptFilename(ticket.ticketNumber),
            });
        } catch (err) {
            Logger.warn(`[TicketService] No se pudo generar transcript: ${err.message}`);
        }

        // 2. Publicar transcript
        const summaryEmbed = EmbedUtils.createInfoEmbed(
            `📁 Transcript — Ticket #${ticket.ticketNumber}`,
            `Ticket cerrado y archivado.`,
        ).addFields(
            { name: '👤 Creado por', value: `<@${ticket.userId}>`, inline: true },
            { name: '🔒 Cerrado por', value: `${interaction.user}`, inline: true },
            { name: '📝 Razón', value: closeReason, inline: false },
            {
                name: '⏳ Duración',
                value: `<t:${Math.floor(new Date(ticket.createdAt).getTime() / 1000)}:F> → <t:${Math.floor(Date.now() / 1000)}:F>`,
                inline: false,
            },
        );

        const transcriptChannel = settings.transcriptChannelId
            ? interaction.guild.channels.cache.get(settings.transcriptChannelId)
            : null;

        if (transcriptChannel) {
            await transcriptChannel
                .send({
                    embeds: [summaryEmbed],
                    files: transcriptFile ? [transcriptFile] : [],
                })
                .catch((err) => Logger.warn(`[TicketService] No se pudo publicar transcript: ${err.message}`));
        }

        // 3. DM al creador
        try {
            const creator = await interaction.guild.members.fetch(ticket.userId);
            await creator.send({
                embeds: [
                    EmbedUtils.createInfoEmbed(
                        `Tu ticket #${ticket.ticketNumber} en ${interaction.guild.name} fue cerrado`,
                        `**Cerrado por:** ${interaction.user.tag}\n**Razón:** ${closeReason}`,
                    ),
                ],
                files: transcriptFile ? [transcriptFile] : [],
            });
        } catch (_) {
            /* DMs cerrados */
        }

        Logger.info(
            `[TicketService] Ticket #${ticket.ticketNumber} cerrado por ${interaction.user.tag} en ${interaction.guild.name}`,
        );

        // 4. Eliminar canal
        setTimeout(() => {
            interaction.channel
                .delete(`Ticket #${ticket.ticketNumber} cerrado`)
                .catch((err) => Logger.warn(`[TicketService] No se pudo borrar el canal: ${err.message}`));
        }, 5000);
    }

    // ─────────────────────────────────────────
    // TRANSCRIPT
    // ─────────────────────────────────────────

    /**
     * Pagina el canal y renderiza el transcript HTML.
     * @private
     */
    async _buildTranscript(channel, ticket, closeReason) {
        const messages: Message[] = [];
        let lastId;

        while (messages.length < 1000) {
            const batch = await channel.messages.fetch({ limit: 100, before: lastId });
            if (batch.size === 0) break;
            messages.push(...batch.values());
            lastId = batch.last().id;
            if (batch.size < 100) break;
        }
        messages.reverse();

        const creator = await channel.client.users.fetch(ticket.userId).catch(() => null);
        return renderTranscriptHtml({
            ticketNumber: ticket.ticketNumber,
            guildName: channel.guild.name,
            channelName: channel.name,
            creatorTag: creator?.tag ?? ticket.userId,
            openedAt: new Date(ticket.createdAt),
            closeReason,
            messages: messages.map((m) => ({
                authorTag: m.author.tag,
                authorId: m.author.id,
                isBot: m.author.bot,
                avatarUrl: m.author.displayAvatarURL({ size: 64 }),
                content: m.content,
                createdTimestamp: m.createdTimestamp,
                attachments: [...m.attachments.values()].map((a) => ({ url: a.url, name: a.name })),
            })),
        });
    }

    // ─────────────────────────────────────────
    // HELPERS
    // ─────────────────────────────────────────

    /**
     * ¿El miembro es staff? (ManageGuild, ManageMessages o rol de soporte)
     * @private
     */
    async _isStaff(member, guildId) {
        if (!member) return false;
        if (
            member.permissions.has(PermissionFlagsBits.ManageGuild) ||
            member.permissions.has(PermissionFlagsBits.ManageMessages)
        )
            return true;

        const settings = await ctx().settings.getSettings(guildId);
        return isTicketStaff({
            hasManageGuild: false,
            hasManageMessages: false,
            supportRoleId: settings.supportRoleId,
            memberRoleIds: [...member.roles.cache.keys()],
        });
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

export default new TicketService();
