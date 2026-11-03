const { AttachmentBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const ticketRepository = require('../repositories/ticketRepository');
const EmbedUtils = require('../utils/embeds');
const Logger = require('../utils/logger');

class TicketService {
    // ─────────────────────────────────────────
    // PANEL
    // ─────────────────────────────────────────

    /**
     * Publica (o vuelve a publicar) el panel de tickets en un canal.
     */
    async postPanel(channel, settings) {
        const embed = EmbedUtils.createInfoEmbed(
            settings.panelTitle,
            settings.panelDescription
        );

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('ticket_create')
                .setLabel(settings.buttonText)
                .setEmoji('🎫')
                .setStyle(ButtonStyle.Primary)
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
        const settings = await ticketRepository.getOrCreateSettings(interaction.guildId);

        if (!settings.enabled)
            return this._ephemeral(interaction, 'El sistema de tickets está desactivado.');

        const userId = interaction.user.id;

        // Límite: un ticket abierto por usuario
        const existing = await ticketRepository.getOpenTicketByUser(interaction.guildId, userId);
        if (existing)
            return this._ephemeral(interaction, `Ya tienes un ticket abierto: <#${existing.channelId}>`);

        await interaction.deferReply({ flags: 64 });

        const reason = interaction.fields.getTextInputValue('ticket_reason_input')?.trim() || 'Sin motivo especificado';
        const ticketNumber = await ticketRepository.nextTicketNumber(interaction.guildId);

        // Canal: ticket-0001-username
        const rawName = interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'user';
        const channelName = `ticket-${String(ticketNumber).padStart(4, '0')}-${rawName}`;

        const category = settings.categoryId
            ? interaction.guild.channels.cache.get(settings.categoryId) ?? null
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
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No pude crear el canal del ticket. Revisa mis permisos y la categoría configurada.')],
            });
        }

        const ticket = await ticketRepository.createTicket({
            guildId: interaction.guildId,
            settingsId: settings.id,
            ticketNumber,
            channelId: channel.id,
            userId,
            reason,
        });

        // Mensaje inicial dentro del ticket
        const embed = EmbedUtils.createInfoEmbed(
            `🎫 Ticket #${ticketNumber}`,
            `Soporte para ${interaction.user}\n**Motivo:** ${reason}`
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
            content: settings.supportRoleId ? `<@&${settings.supportRoleId}> ${interaction.user}` : `${interaction.user}`,
            embeds: [embed],
            components: [row],
        });

        await interaction.editReply({
            embeds: [EmbedUtils.createSuccessEmbed('Ticket creado', `Tu ticket es ${channel}`)],
        });

        Logger.info(`[TicketService] Ticket #${ticketNumber} creado por ${interaction.user.tag} en ${interaction.guild.name}`);
        return ticket;
    }

    // ─────────────────────────────────────────
    // CLAIM
    // ─────────────────────────────────────────

    /**
     * Procesa el botón de reclamar (customId: ticket_claim).
     */
    async handleClaim(interaction) {
        const ticket = await ticketRepository.getTicketByChannel(interaction.channelId);
        if (!ticket || ticket.status === 'CLOSED')
            return this._ephemeral(interaction, 'Este ticket ya está cerrado.');

        if (!await this._isStaff(interaction.member, ticket.guildId))
            return this._ephemeral(interaction, 'Solo el staff puede reclamar tickets.');

        if (ticket.claimedBy === interaction.user.id)
            return this._ephemeral(interaction, 'Ya reclamaste este ticket.');

        const updated = await ticketRepository.claimTicket(interaction.channelId, interaction.user.id);

        const embed = EmbedUtils.createSuccessEmbed(
            'Ticket reclamado',
            `✋ ${interaction.user} ahora está a cargo de este ticket.`
        ).addFields(
            { name: '👤 Creado por', value: `<@${updated.userId}>`, inline: true },
            { name: '⏱️ Reclamado', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true },
        );

        await interaction.reply({ embeds: [embed] });
        Logger.info(`[TicketService] Ticket #${updated.ticketNumber} reclamado por ${interaction.user.tag}`);
    }

    // ─────────────────────────────────────────
    // CLOSE
    // ─────────────────────────────────────────

    /**
     * Procesa el modal de cierre (customId: ticket_close_modal).
     */
    async handleCloseModal(interaction) {
        const ticket = await ticketRepository.getTicketByChannel(interaction.channelId);
        if (!ticket || ticket.status === 'CLOSED')
            return this._ephemeral(interaction, 'Este ticket ya está cerrado.');

        const isStaff = await this._isStaff(interaction.member, ticket.guildId);
        if (!isStaff && ticket.userId !== interaction.user.id)
            return this._ephemeral(interaction, 'Solo el creador del ticket o el staff pueden cerrarlo.');

        const closeReason = interaction.fields.getTextInputValue('ticket_close_reason')?.trim() || 'Sin razón especificada';

        await interaction.reply({
            embeds: [EmbedUtils.createWarningEmbed('Cerrando ticket...', '🔒 Generando transcript y cerrando. El canal se eliminará en unos segundos.')],
        });

        const settings = await ticketRepository.getOrCreateSettings(ticket.guildId);

        // 1. Transcript (antes de borrar el canal)
        let transcriptFile = null;
        try {
            const html = await this._buildTranscript(interaction.channel, ticket, closeReason);
            transcriptFile = new AttachmentBuilder(
                Buffer.from(html, 'utf-8'),
                { name: `transcript-ticket-${String(ticket.ticketNumber).padStart(4, '0')}.html` }
            );
        } catch (err) {
            Logger.warn(`[TicketService] No se pudo generar transcript: ${err.message}`);
        }

        // 2. Marcar cerrado
        await ticketRepository.closeTicket(interaction.channelId, interaction.user.id, closeReason);

        // 3. Publicar transcript
        const summaryEmbed = EmbedUtils.createInfoEmbed(
            `📁 Transcript — Ticket #${ticket.ticketNumber}`,
            `Ticket cerrado y archivado.`
        ).addFields(
            { name: '👤 Creado por',   value: `<@${ticket.userId}>`,                          inline: true },
            { name: '🔒 Cerrado por',  value: `${interaction.user}`,                          inline: true },
            { name: '📝 Razón',        value: closeReason,                                    inline: false },
            { name: '⏳ Duración',     value: `<t:${Math.floor(new Date(ticket.createdAt).getTime() / 1000)}:F> → <t:${Math.floor(Date.now() / 1000)}:F>`, inline: false },
        );

        const transcriptChannel = settings.transcriptChannelId
            ? interaction.guild.channels.cache.get(settings.transcriptChannelId)
            : null;

        if (transcriptChannel) {
            await transcriptChannel.send({
                embeds: [summaryEmbed],
                files: transcriptFile ? [transcriptFile] : [],
            }).catch(err => Logger.warn(`[TicketService] No se pudo publicar transcript: ${err.message}`));
        }

        // 4. DM al creador
        try {
            const creator = await interaction.guild.members.fetch(ticket.userId);
            await creator.send({
                embeds: [EmbedUtils.createInfoEmbed(
                    `Tu ticket #${ticket.ticketNumber} en ${interaction.guild.name} fue cerrado`,
                    `**Cerrado por:** ${interaction.user.tag}\n**Razón:** ${closeReason}`
                )],
                files: transcriptFile ? [transcriptFile] : [],
            });
        } catch (_) { /* DMs cerrados */ }

        Logger.info(`[TicketService] Ticket #${ticket.ticketNumber} cerrado por ${interaction.user.tag} en ${interaction.guild.name}`);

        // 5. Eliminar canal
        setTimeout(() => {
            interaction.channel.delete(`Ticket #${ticket.ticketNumber} cerrado`).catch(err =>
                Logger.warn(`[TicketService] No se pudo borrar el canal: ${err.message}`)
            );
        }, 5000);
    }

    // ─────────────────────────────────────────
    // TRANSCRIPT
    // ─────────────────────────────────────────

    /**
     * Genera un transcript HTML simple del canal.
     * @private
     */
    async _buildTranscript(channel, ticket, closeReason) {
        const messages = [];
        let lastId;

        while (messages.length < 1000) {
            const batch = await channel.messages.fetch({ limit: 100, before: lastId });
            if (batch.size === 0) break;
            messages.push(...batch.values());
            lastId = batch.last().id;
            if (batch.size < 100) break;
        }
        messages.reverse();

        const esc = s => String(s ?? '')
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');

        const rows = messages.map(m => {
            const time = new Date(m.createdTimestamp).toISOString();
            const avatar = m.author.displayAvatarURL({ size: 64 }).replace(/"/g, '&quot;');
            const content = m.content
                ? esc(m.content).replace(/\n/g, '<br>')
                : '<em>(sin contenido de texto)</em>';
            const attachments = m.attachments.size > 0
                ? `<div class="atts">${  [...m.attachments.values()].map(a => `<a href="${esc(a.url)}">📎 ${esc(a.name)}</a>`).join(' ')  }</div>`
                : '';
            const bot = m.author.bot ? '<span class="bot">BOT</span>' : '';

            return `
            <div class="msg">
              <img src="${avatar}" alt="">
              <div>
                <div class="meta"><strong>${esc(m.author.tag)}</strong> ${bot} <span class="time">${time}</span></div>
                <div class="body">${content}</div>
                ${attachments}
              </div>
            </div>`;
        }).join('\n');

        const guildName = esc(channel.guild.name);
        const channelName = esc(channel.name);
        const creator = esc((await channel.client.users.fetch(ticket.userId).catch(() => null))?.tag ?? ticket.userId);
        const closed = esc(closeReason);

        return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Transcript — Ticket #${ticket.ticketNumber} (${guildName})</title>
<style>
  body { background: #1e1f22; color: #dbdee1; font-family: 'Segoe UI', Arial, sans-serif; margin: 0; padding: 24px; }
  .header { background: #2b2d31; border-radius: 8px; padding: 16px 20px; margin-bottom: 24px; }
  .header h1 { margin: 0 0 8px; font-size: 20px; color: #fff; }
  .header p { margin: 2px 0; font-size: 13px; color: #b5bac1; }
  .msg { display: flex; gap: 12px; padding: 8px 12px; border-radius: 6px; }
  .msg:hover { background: #2b2d31; }
  .msg img { width: 40px; height: 40px; border-radius: 50%; flex-shrink: 0; }
  .meta { font-size: 13px; color: #b5bac1; }
  .meta strong { color: #fff; font-size: 14px; }
  .time { font-size: 11px; color: #80848e; }
  .body { font-size: 14px; line-height: 1.4; word-wrap: break-word; }
  .atts a { color: #00a8fc; font-size: 13px; margin-right: 8px; }
  .bot { background: #5865f2; color: #fff; border-radius: 3px; font-size: 10px; padding: 1px 4px; vertical-align: middle; }
</style>
</head>
<body>
  <div class="header">
    <h1>🎫 Ticket #${ticket.ticketNumber} — ${guildName}</h1>
    <p><strong>Canal:</strong> #${channelName}</p>
    <p><strong>Creado por:</strong> ${creator}</p>
    <p><strong>Abierto:</strong> ${new Date(ticket.createdAt).toISOString()}</p>
    <p><strong>Razón de cierre:</strong> ${closed}</p>
    <p><strong>Mensajes:</strong> ${messages.length}</p>
  </div>
  ${rows}
</body>
</html>`;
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
        if (member.permissions.has(PermissionFlagsBits.ManageGuild) ||
            member.permissions.has(PermissionFlagsBits.ManageMessages)) return true;

        const settings = await ticketRepository.getOrCreateSettings(guildId);
        return Boolean(settings.supportRoleId && member.roles.cache.has(settings.supportRoleId));
    }

    /**
     * Respuesta efímera de error.
     * @private
     */
    async _ephemeral(interaction, message) {
        return interaction.reply({
            embeds: [EmbedUtils.createErrorEmbed('Acción denegada', message)],
            flags: 64,
        }).catch(() => {});
    }
}

module.exports = new TicketService();
