import type { Message } from 'discord.js';
/**
 * Tickets con paneles: publicación, apertura (con modal), reclamo, cierre, reapertura y borrado.
 * La lógica pura (nombres, variables, staff) vive en @split/core; aquí está el I/O de Discord.
 * customIds: tkt:open:<panelId>:<botón> · tkt:modal:<panelId> · tkt:claim · tkt:close · tkt:close:yes|no ·
 *            tkt:closemodal · tkt:reopen · tkt:delete
 */
import {
    ActionRowBuilder,
    AttachmentBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    EmbedBuilder,
    MessageFlags,
    ModalBuilder,
    PermissionFlagsBits,
    TextInputBuilder,
    TextInputStyle,
} from 'discord.js';
import {
    createTicketsModule,
    hasReachedTicketLimit,
    isPanelStaff,
    renderPanelChannelName,
    renderTranscriptHtml,
    resolveTicketText,
    transcriptFilename,
} from '@split/core';
import type { TicketPanelData, TicketTextVars } from '@split/core';
import { parsePanelConfig } from '@split/contracts';
import type { TicketPanelConfig } from '@split/contracts';
import db from '../database/index.js';
import Logger from '../utils/logger.js';
import { appendRows, buildTemplatedPayload } from '../utils/messageTemplate.js';

let mod: ReturnType<typeof createTicketsModule> | null = null;
function ctx() {
    if (!mod) mod = createTicketsModule({ prisma: db.getPrisma() });
    return mod;
}

const SWEEP_MS = 10_000;
const CLOSE_DELETE_DELAY_MS = 5_000;
const BUTTON_STYLE = {
    primary: ButtonStyle.Primary,
    secondary: ButtonStyle.Secondary,
    success: ButtonStyle.Success,
    danger: ButtonStyle.Danger,
} as const;

const EPHEMERAL = MessageFlags.Ephemeral;

function btn(id: string, label: string, style: ButtonStyle, emoji?: string) {
    const button = new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);
    if (emoji) button.setEmoji(emoji);
    return button;
}

class TicketPanelService {
    private timer: ReturnType<typeof setInterval> | null = null;

    // ── Publicación ──────────────────────────────

    /** Recoge las peticiones de publicación del dashboard cada pocos segundos. */
    start(client) {
        if (this.timer) return;
        this.timer = setInterval(() => {
            void this.publishPending(client).catch((error) => Logger.warn(`[TicketPanels] barrido: ${error.message}`));
        }, SWEEP_MS);
        this.timer.unref();
    }

    stop() {
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
    }

    async publishPending(client) {
        const pending = await ctx().panels.listPendingPublish();
        for (const panel of pending) await this.publish(client, panel);
    }

    /** Publica o edita el mensaje del panel; el resultado queda anotado en la base de datos. */
    async publish(client, panel: TicketPanelData) {
        try {
            const channel = await client.channels.fetch(panel.channelId).catch(() => null);
            if (!channel?.isTextBased?.() || !channel.guild || channel.guild.id !== panel.guildId) {
                throw new Error('El canal del panel no existe o no es de texto.');
            }
            const payload = this.buildPanelPayload(panel, channel.guild.name);
            let message: any = null;
            if (panel.messageId) message = await channel.messages.fetch(panel.messageId).catch(() => null);
            if (message?.editable) {
                message = await message.edit(payload);
            } else {
                message = await channel.send(payload);
            }
            await ctx().panels.markPublished(panel.id, message.id);
            Logger.info(`[TicketPanels] Panel #${panel.id} publicado en ${panel.guildId}`);
        } catch (error) {
            Logger.warn(`[TicketPanels] No se pudo publicar el panel #${panel.id}: ${error.message}`);
            await ctx().panels.markPublishError(panel.id, error.message);
        }
    }

    buildPanelPayload(panel: TicketPanelData, guildName: string) {
        const config = parsePanelConfig(panel.config);
        const resolve = (text: string) =>
            resolveTicketText(text, { panelName: panel.name }).replace(/\{server\.name\}/g, guildName);
        const rows: ActionRowBuilder<ButtonBuilder>[] = [];
        const row = new ActionRowBuilder<ButtonBuilder>();
        config.buttons.forEach((button, index) => {
            row.addComponents(
                btn(
                    `tkt:open:${panel.id}:${index}`,
                    resolve(button.label).slice(0, 80),
                    BUTTON_STYLE[button.style],
                    button.emoji ?? undefined,
                ),
            );
        });
        rows.push(row);
        return appendRows(buildTemplatedPayload(config.panelMessage, resolve), rows);
    }

    // ── Apertura ─────────────────────────────────

    /** Botón del panel: valida el límite y muestra el modal de preguntas (o abre directamente). */
    async handleOpenButton(interaction, panelId: number, buttonIndex: number) {
        const source = await ctx().panels.getById(panelId);
        if (!source) return this._reply(interaction, 'Este panel ya no existe.');
        const sourceConfig = parsePanelConfig(source.config);
        const targetId = sourceConfig.buttons[buttonIndex]?.targetPanelId ?? panelId;
        const panel = targetId === panelId ? source : await ctx().panels.getById(targetId);
        if (!panel || panel.guildId !== interaction.guildId)
            return this._reply(interaction, 'Este panel ya no existe.');
        const config = parsePanelConfig(panel.config);

        const open = await ctx().tickets.countOpenByUserAndPanel(interaction.guildId, interaction.user.id, panel.id);
        if (hasReachedTicketLimit(open, config.maxPerMember)) {
            return this._reply(
                interaction,
                `Ya tienes el máximo de tickets abiertos en este panel (${config.maxPerMember}).`,
            );
        }

        if (config.questions.length === 0) {
            await interaction.deferReply({ flags: EPHEMERAL });
            return this.createTicket(interaction, panel, []);
        }
        const modal = new ModalBuilder().setCustomId(`tkt:modal:${panel.id}`).setTitle(panel.name.slice(0, 45));
        config.questions.forEach((question, index) => {
            const input = new TextInputBuilder()
                .setCustomId(`q${index}`)
                .setLabel(question.label)
                .setStyle(question.style === 'short' ? TextInputStyle.Short : TextInputStyle.Paragraph)
                .setRequired(question.required);
            if (question.placeholder) input.setPlaceholder(question.placeholder);
            if (question.minLength) input.setMinLength(question.minLength);
            if (question.maxLength) input.setMaxLength(question.maxLength);
            modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
        });
        await interaction.showModal(modal);
    }

    async handleOpenModal(interaction, panelId: number) {
        const panel = await ctx().panels.getById(panelId);
        if (!panel || panel.guildId !== interaction.guildId)
            return this._reply(interaction, 'Este panel ya no existe.');
        const config = parsePanelConfig(panel.config);
        const open = await ctx().tickets.countOpenByUserAndPanel(interaction.guildId, interaction.user.id, panel.id);
        if (hasReachedTicketLimit(open, config.maxPerMember)) {
            return this._reply(
                interaction,
                `Ya tienes el máximo de tickets abiertos en este panel (${config.maxPerMember}).`,
            );
        }
        const answers = config.questions.map((question, index) => ({
            label: question.label,
            value: interaction.fields.getTextInputValue(`q${index}`)?.trim() ?? '',
        }));
        await interaction.deferReply({ flags: EPHEMERAL });
        return this.createTicket(interaction, panel, answers);
    }

    _overwrites(guild, userId: string, config: TicketPanelConfig) {
        const member = [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.EmbedLinks,
        ];
        const overwrites: Array<{ id: unknown; allow?: bigint[]; deny?: bigint[] }> = [
            { id: guild.roles.everyone, deny: [PermissionFlagsBits.ViewChannel] },
            { id: userId, allow: member },
            {
                id: guild.members.me.id,
                allow: [...member, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages],
            },
        ];
        for (const roleId of config.supportRoleIds) {
            overwrites.push({ id: roleId, allow: [...member, PermissionFlagsBits.ManageMessages] });
        }
        return overwrites;
    }

    async createTicket(interaction, panel: TicketPanelData, answers: Array<{ label: string; value: string }>) {
        const config = parsePanelConfig(panel.config);
        const guild = interaction.guild;
        try {
            await ctx().settings.getSettings(guild.id); // asegura la fila que lleva el contador
            const number = await ctx().tickets.nextTicketNumber(guild.id);
            const name = renderPanelChannelName(config.channelName, {
                number,
                username: interaction.user.username,
                panelName: panel.name,
            });
            const parentId = config.openCategoryId ?? interaction.channel?.parentId ?? undefined;
            const channel = await guild.channels.create({
                name,
                type: ChannelType.GuildText,
                parent: parentId,
                permissionOverwrites: this._overwrites(guild, interaction.user.id, config),
                reason: `Ticket #${number} — ${interaction.user.tag}`,
            });

            const reason = answers.find((a) => a.value)?.value.slice(0, 500) ?? 'Sin motivo especificado';
            const ticket = await ctx().createRecord.execute({
                guildId: guild.id,
                ticketNumber: number,
                channelId: channel.id,
                userId: interaction.user.id,
                reason,
                panelId: panel.id,
                answers: answers.length > 0 ? answers : null,
            });

            const vars: TicketTextVars = {
                userMention: `${interaction.user}`,
                userName: interaction.user.username,
                panelName: panel.name,
                ticketNumber: number,
            };
            await this._sendWelcome(channel, interaction.user, config, vars, answers);
            await this._log(
                guild,
                config,
                '🎫 Ticket abierto',
                `${interaction.user} abrió el ticket #${number} (${channel}).`,
                panel.name,
            );
            await interaction.editReply({ content: `✅ Tu ticket está listo: ${channel}` });
            Logger.info(`[TicketPanels] Ticket #${number} (${panel.name}) creado por ${interaction.user.tag}`);
            return ticket;
        } catch (error) {
            Logger.error(`[TicketPanels] Error creando ticket: ${error.message}`);
            return interaction.editReply({
                content: '❌ No pude crear el ticket. Revisa mis permisos y la categoría configurada en el panel.',
            });
        }
    }

    async _sendWelcome(channel, user, config: TicketPanelConfig, vars: TicketTextVars, answers) {
        const resolve = (text: string) => resolveTicketText(text, vars);
        const mentions = [`${user}`, ...config.supportRoleIds.map((id) => `<@&${id}>`)].join(' ');
        const rows: ActionRowBuilder<ButtonBuilder>[] = [];
        const controls = new ActionRowBuilder<ButtonBuilder>();
        if (config.showClaimButton && config.claimEnabled)
            controls.addComponents(btn('tkt:claim', 'Asumir', ButtonStyle.Success, '✋'));
        if (config.showCloseButton) controls.addComponents(btn('tkt:close', 'Cerrar', ButtonStyle.Danger, '🔒'));
        if (controls.components.length > 0) rows.push(controls);

        const welcome = appendRows(buildTemplatedPayload(config.welcome, resolve), rows);
        const isV2 = 'flags' in welcome && welcome.flags !== undefined;
        // Components V2 no admite `content`: las menciones van en un mensaje aparte.
        if (isV2) {
            await channel.send({ content: mentions, allowedMentions: { parse: ['users', 'roles'] } });
            await channel.send(welcome);
        } else {
            await channel.send({ ...welcome, content: mentions, allowedMentions: { parse: ['users', 'roles'] } });
        }
        if (config.texts.open.trim()) await channel.send({ content: resolve(config.texts.open) });
        if (answers.length > 0) {
            const embed = new EmbedBuilder().setColor(0x7c5cff).setTitle('Respuestas');
            for (const answer of answers) {
                embed.addFields({ name: answer.label.slice(0, 256), value: (answer.value || '—').slice(0, 1024) });
            }
            await channel.send({ embeds: [embed] });
        }
    }

    // ── Staff / panel de un ticket ───────────────

    async _context(interaction) {
        const ticket = await ctx().tickets.getTicketByChannel(interaction.channelId);
        if (!ticket?.panelId) return null;
        const panel = await ctx().panels.getById(ticket.panelId);
        if (!panel) return null;
        const config = parsePanelConfig(panel.config);
        const isStaff = isPanelStaff({
            hasManageGuild: interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false,
            supportRoleIds: config.supportRoleIds,
            memberRoleIds: interaction.member ? [...interaction.member.roles.cache.keys()] : null,
        });
        return { ticket, panel, config, isStaff };
    }

    // ── Asumir ───────────────────────────────────

    async handleClaim(interaction) {
        const context = await this._context(interaction);
        if (!context) return this._reply(interaction, 'Este ticket no pertenece a un panel.');
        const { ticket, panel, config, isStaff } = context;
        if (!config.claimEnabled) return this._reply(interaction, 'Asumir tickets está desactivado en este panel.');
        const result = await ctx().claim.execute({
            channelId: interaction.channelId,
            userId: interaction.user.id,
            isStaff,
        });
        if (!result.claimed) {
            if (result.error === 'NOT_STAFF')
                return this._reply(interaction, 'Solo el equipo de soporte puede asumir tickets.');
            if (result.error === 'ALREADY_CLAIMED') return this._reply(interaction, 'Ya asumiste este ticket.');
            return this._reply(interaction, 'Este ticket ya está cerrado.');
        }
        const text = resolveTicketText(config.texts.claim, {
            staffMention: `${interaction.user}`,
            userMention: `<@${ticket.userId}>`,
            panelName: panel.name,
            ticketNumber: ticket.ticketNumber,
        });
        await interaction.reply({ content: text, allowedMentions: { parse: [] } });
    }

    // ── Cerrar ───────────────────────────────────

    /** Botón "Cerrar": con confirmación pide un OK antes del modal del motivo. */
    async handleCloseButton(interaction) {
        const context = await this._context(interaction);
        if (!context) return this._reply(interaction, 'Este ticket no pertenece a un panel.');
        const { ticket, panel, config, isStaff } = context;
        if (!isStaff && ticket.userId !== interaction.user.id) {
            return this._reply(interaction, 'Solo el creador del ticket o el soporte pueden cerrarlo.');
        }
        if (!config.confirmClose) return interaction.showModal(this._closeModal());
        const text = resolveTicketText(config.texts.closeConfirm, {
            panelName: panel.name,
            ticketNumber: ticket.ticketNumber,
            userMention: `<@${ticket.userId}>`,
        });
        await interaction.reply({
            content: text,
            flags: EPHEMERAL,
            components: [
                new ActionRowBuilder<ButtonBuilder>().addComponents(
                    btn('tkt:close:yes', 'Cerrar ticket', ButtonStyle.Danger),
                    btn('tkt:close:no', 'Cancelar', ButtonStyle.Secondary),
                ),
            ],
        });
    }

    _closeModal() {
        return new ModalBuilder()
            .setCustomId('tkt:closemodal')
            .setTitle('Cerrar ticket')
            .addComponents(
                new ActionRowBuilder<TextInputBuilder>().addComponents(
                    new TextInputBuilder()
                        .setCustomId('reason')
                        .setLabel('Motivo del cierre')
                        .setStyle(TextInputStyle.Paragraph)
                        .setRequired(false)
                        .setMaxLength(500),
                ),
            );
    }

    async handleCloseConfirm(interaction, confirmed: boolean) {
        if (!confirmed) return interaction.update({ content: 'Cierre cancelado.', components: [] });
        return interaction.showModal(this._closeModal());
    }

    async handleCloseModal(interaction) {
        const context = await this._context(interaction);
        if (!context) return this._reply(interaction, 'Este ticket no pertenece a un panel.');
        const { ticket, isStaff } = context;
        if (!isStaff && ticket.userId !== interaction.user.id) {
            return this._reply(interaction, 'Solo el creador del ticket o el soporte pueden cerrarlo.');
        }
        const reason = interaction.fields.getTextInputValue('reason')?.trim() || 'Sin motivo especificado';
        await interaction.deferReply({ flags: EPHEMERAL });
        const closed = await this.closeTicket({
            guild: interaction.guild,
            channel: interaction.channel,
            closerId: interaction.user.id,
            closerMention: `${interaction.user}`,
            reason,
            isStaff,
        });
        await interaction.editReply({ content: closed ? '🔒 Ticket cerrado.' : 'Este ticket ya estaba cerrado.' });
    }

    /** Cierre completo (botón o salida del miembro): registro, transcripción, DM y archivo/borrado del canal. */
    async closeTicket(input: {
        guild;
        channel;
        closerId: string;
        closerMention: string;
        reason: string;
        isStaff: boolean;
    }) {
        const { guild, channel } = input;
        const result = await ctx().close.execute({
            channelId: channel.id,
            closerUserId: input.closerId,
            reason: input.reason,
            isStaff: input.isStaff,
        });
        if (!result.closed) return false;
        const { ticket } = result;
        const panel = ticket.panelId ? await ctx().panels.getById(ticket.panelId) : null;
        const config = parsePanelConfig(panel?.config);
        const vars: TicketTextVars = {
            staffMention: input.closerMention,
            userMention: `<@${ticket.userId}>`,
            panelName: panel?.name ?? '',
            ticketNumber: ticket.ticketNumber,
            reason: input.reason,
        };

        await channel
            .send({ content: resolveTicketText(config.texts.close, vars), allowedMentions: { parse: [] } })
            .catch(() => undefined);

        let file: AttachmentBuilder | null = null;
        try {
            const html = await this._transcript(channel, ticket, input.reason);
            file = new AttachmentBuilder(Buffer.from(html, 'utf-8'), { name: transcriptFilename(ticket.ticketNumber) });
        } catch (error) {
            Logger.warn(`[TicketPanels] Transcript: ${error.message}`);
        }
        const summary = new EmbedBuilder()
            .setColor(0x7c5cff)
            .setTitle(`📁 Ticket #${ticket.ticketNumber} cerrado`)
            .addFields(
                { name: 'Creado por', value: `<@${ticket.userId}>`, inline: true },
                { name: 'Cerrado por', value: input.closerMention, inline: true },
                { name: 'Motivo', value: input.reason.slice(0, 1024) },
            );
        const transcriptChannel = config.transcriptChannelId
            ? guild.channels.cache.get(config.transcriptChannelId)
            : null;
        if (transcriptChannel?.isTextBased()) {
            await transcriptChannel
                .send({ embeds: [summary], files: file ? [file] : [] })
                .catch((error) => Logger.warn(`[TicketPanels] ${error.message}`));
        }
        await this._log(
            guild,
            config,
            '🔒 Ticket cerrado',
            `Ticket #${ticket.ticketNumber} cerrado por ${input.closerMention}. Motivo: ${input.reason}`,
            panel?.name,
        );
        guild.members.fetch(ticket.userId).then(
            (creator) =>
                creator
                    .send({
                        embeds: [summary.setTitle(`Tu ticket #${ticket.ticketNumber} en ${guild.name} fue cerrado`)],
                        files: file ? [file] : [],
                    })
                    .catch(() => undefined),
            () => undefined,
        );

        if (config.closedCategoryId && guild.channels.cache.has(config.closedCategoryId)) {
            await this._archive(channel, ticket, config, vars);
        } else {
            await channel
                .send({ content: resolveTicketText(config.texts.delete, vars), allowedMentions: { parse: [] } })
                .catch(() => undefined);
            setTimeout(() => {
                channel
                    .delete(`Ticket #${ticket.ticketNumber} cerrado`)
                    .catch((error) => Logger.warn(`[TicketPanels] ${error.message}`));
            }, CLOSE_DELETE_DELAY_MS);
        }
        return true;
    }

    /** Mueve el ticket a la categoría de cerrados, retira al creador y deja los controles del staff. */
    async _archive(channel, ticket, config: TicketPanelConfig, vars: TicketTextVars) {
        try {
            await channel.setParent(config.closedCategoryId, { lockPermissions: false });
            await channel.permissionOverwrites.edit(ticket.userId, { SendMessages: false, ViewChannel: false });
            await channel.send({
                content: resolveTicketText(config.texts.control, vars),
                allowedMentions: { parse: [] },
                components: [
                    new ActionRowBuilder<ButtonBuilder>().addComponents(
                        btn('tkt:reopen', 'Reabrir', ButtonStyle.Success, '🔓'),
                        btn('tkt:delete', 'Eliminar', ButtonStyle.Danger, '🗑️'),
                    ),
                ],
            });
        } catch (error) {
            Logger.warn(`[TicketPanels] No se pudo archivar el ticket: ${error.message}`);
        }
    }

    async handleReopen(interaction) {
        const context = await this._context(interaction);
        if (!context?.isStaff) return this._reply(interaction, 'Solo el equipo de soporte puede reabrir tickets.');
        const { ticket, config } = context;
        await interaction.deferReply({ flags: EPHEMERAL });
        await ctx().tickets.reopenTicket(interaction.channelId);
        const channel = interaction.channel;
        await channel.permissionOverwrites
            .edit(ticket.userId, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true })
            .catch(() => undefined);
        if (config.openCategoryId)
            await channel.setParent(config.openCategoryId, { lockPermissions: false }).catch(() => undefined);
        await channel.send({ content: `🔓 Ticket reabierto por ${interaction.user}. <@${ticket.userId}>` });
        await interaction.editReply({ content: 'Ticket reabierto.' });
    }

    async handleDelete(interaction) {
        const context = await this._context(interaction);
        if (!context?.isStaff) return this._reply(interaction, 'Solo el equipo de soporte puede eliminar tickets.');
        const { ticket, panel, config } = context;
        await interaction.reply({
            content: resolveTicketText(config.texts.delete, {
                panelName: panel.name,
                ticketNumber: ticket.ticketNumber,
            }),
            allowedMentions: { parse: [] },
        });
        await this._log(
            interaction.guild,
            config,
            '🗑️ Ticket eliminado',
            `Ticket #${ticket.ticketNumber} eliminado por ${interaction.user}.`,
            panel.name,
        );
        setTimeout(() => {
            interaction.channel
                .delete(`Ticket #${ticket.ticketNumber} eliminado`)
                .catch((error) => Logger.warn(`[TicketPanels] ${error.message}`));
        }, CLOSE_DELETE_DELAY_MS);
    }

    // ── Salida de miembros ───────────────────────

    /** Cierra los tickets de quien se va, en los paneles que lo piden. */
    async handleMemberLeave(member) {
        const tickets = await ctx().tickets.listOpenByUser(member.guild.id, member.id);
        for (const ticket of tickets) {
            if (!ticket.panelId) continue;
            const panel = await ctx().panels.getById(ticket.panelId);
            if (!panel || !parsePanelConfig(panel.config).closeOnLeave) continue;
            const channel = member.guild.channels.cache.get(ticket.channelId);
            if (!channel) continue;
            await this.closeTicket({
                guild: member.guild,
                channel,
                closerId: member.client.user.id,
                closerMention: `${member.client.user}`,
                reason: 'El miembro abandonó el servidor',
                isStaff: true,
            }).catch((error) => Logger.warn(`[TicketPanels] cierre al salir: ${error.message}`));
        }
    }

    // ── Helpers ──────────────────────────────────

    async _transcript(channel, ticket, reason: string) {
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
            closeReason: reason,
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

    async _log(guild, config: TicketPanelConfig, title: string, description: string, panelName?: string) {
        if (!config.logChannelId) return;
        const channel = guild.channels.cache.get(config.logChannelId);
        if (!channel?.isTextBased()) return;
        const embed = new EmbedBuilder().setColor(0x7c5cff).setTitle(title).setDescription(description).setTimestamp();
        if (panelName) embed.setFooter({ text: panelName });
        await channel.send({ embeds: [embed], allowedMentions: { parse: [] } }).catch(() => undefined);
    }

    async _reply(interaction, message: string) {
        const payload = { content: message, flags: EPHEMERAL };
        if (interaction.deferred || interaction.replied) return interaction.followUp(payload).catch(() => undefined);
        return interaction.reply(payload).catch(() => undefined);
    }
}

export default new TicketPanelService();
