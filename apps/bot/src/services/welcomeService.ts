import welcomeRepo from '../repositories/welcomeRepository.js';
import { EmbedBuilder, MessageFlags } from 'discord.js';
import _placeholders from '../utils/placeholders.js';
const { processPlaceholders, listPlaceholders } = _placeholders;
import Logger from '../utils/logger.js';
import { applyTemplate } from '../utils/messageTemplate.js';
import type { ImageAttachment } from '../utils/messageTemplate.js';
import { parseTemplate } from '@split/contracts';
import { renderImageCard } from '../utils/welcomeImage.js';

/**
 * Servicio de lógica de negocio para bienvenida y salidas
 * @module services/welcomeService
 */
export default {
    // ─────────────────────────────────────────
    // RENDER COMÚN
    // ─────────────────────────────────────────

    /**
     * Construye el payload (content/embeds) para un miembro según la config.
     * @private
     */
    async _buildPayload(config, member, channelId, inviter = null) {
        const rawMessage = config.message ?? '¡Bienvenido {user} a {guild}! 🎉';
        const text = processPlaceholders(rawMessage, member, { channelId, inviter });

        const resolve = (value: string) => processPlaceholders(value, member, { channelId, inviter });
        const image = await this._renderImage(config.template, member, resolve);
        return applyTemplate(this._classicWelcome(config, member, text), config.template, resolve, image);
    },

    /**
     * Genera la tarjeta PNG si la plantilla la activa; un fallo nunca bloquea el mensaje.
     * @private
     * @returns {Promise<ImageAttachment | undefined>}
     */
    async _renderImage(rawTemplate, member, resolve): Promise<ImageAttachment | undefined> {
        const card = parseTemplate(rawTemplate)?.image;
        if (!card?.enabled) return undefined;
        try {
            const buffer = await renderImageCard(
                card,
                {
                    title: resolve(card.title),
                    username: member.displayName ?? member.user.username,
                    message: resolve(card.message),
                },
                member.user.displayAvatarURL({ extension: 'png', size: 256, forceStatic: true }),
            );
            return { buffer, name: 'card.png' };
        } catch (error) {
            Logger.warn(`No se pudo generar la imagen de tarjeta: ${error.message}`);
            return undefined;
        }
    },

    /** @private Texto o embed clásico de bienvenida. */
    _classicWelcome(config, member, text) {
        if (!config.embedEnabled) {
            return { content: text };
        }

        const embed = new EmbedBuilder()
            .setDescription(text)
            .setColor(config.embedColor ?? '#7C5CFF')
            .setTimestamp()
            .setFooter({ text: processPlaceholders(config.embedFooter ?? 'Bot desarrollado con ❤️', member) });

        if (config.embedTitle) {
            embed.setTitle(processPlaceholders(config.embedTitle, member));
        }
        if (config.embedImageUrl) {
            embed.setImage(config.embedImageUrl);
        }
        // Miniatura: configurada o avatar del usuario
        embed.setThumbnail(config.embedThumbnailUrl ?? member.user.displayAvatarURL({ size: 256 }));

        return { embeds: [embed] };
    },

    // ─────────────────────────────────────────
    // WELCOME
    // ─────────────────────────────────────────

    /**
     * Maneja el evento de unión de un miembro al servidor
     * @param {import('discord.js').GuildMember} member
     */
    async handleMemberJoin(member, inviter = null) {
        // Ignorar bots
        if (member.user.bot) return;

        const config = await welcomeRepo.get(member.guild.id);

        if (!config?.enabled || !config.channelId) {
            Logger.debug(`Welcome deshabilitado o sin canal en ${member.guild.id}`);
        } else {
            const channel = member.guild.channels.cache.get(config.channelId);
            if (!channel?.isTextBased() || !channel.permissionsFor(member.client.user)?.has('SendMessages')) {
                Logger.warn(`No se puede enviar welcome: canal inválido o sin permisos en ${member.guild.id}`);
            } else {
                const payload = await this._buildPayload(config, member, config.channelId, inviter);
                try {
                    await channel.send(payload);
                    Logger.info(`✅ Welcome enviado a ${member.user.tag} en ${member.guild.name}`);
                } catch (error) {
                    Logger.error(`❌ Error enviando welcome: ${error.message}`, {
                        guildId: member.guild.id,
                        channelId: config.channelId,
                    });
                }
            }
        }

        // DM de bienvenida
        if (config?.dmEnabled && config.dmMessage) {
            try {
                const dmText = processPlaceholders(config.dmMessage, member);
                await member.send({ content: dmText });
                Logger.info(`✉️ DM de bienvenida enviado a ${member.user.tag}`);
            } catch (_) {
                Logger.debug(`DMs cerrados para ${member.user.tag}`);
            }
        }

        // Autorol
        if (config?.autoRoleId) {
            try {
                const role = member.guild.roles.cache.get(config.autoRoleId);
                if (role && role.editable) {
                    await member.roles.add(role, 'Autorol de bienvenida');
                    Logger.info(`🎭 Autorol ${role.name} otorgado a ${member.user.tag}`);
                } else {
                    Logger.warn(`Autorol no asignable (no existe o no editable) en ${member.guild.id}`);
                }
            } catch (error) {
                Logger.warn(`No se pudo asignar autorol a ${member.user.tag}: ${error.message}`);
            }
        }
    },

    // ─────────────────────────────────────────
    // LEAVE
    // ─────────────────────────────────────────

    /**
     * Maneja el evento de salida de un miembro
     * @param {import('discord.js').GuildMember} member
     */
    async handleMemberLeave(member) {
        if (member.user.bot) return;

        const config = await welcomeRepo.getLeave(member.guild.id);
        if (!config?.enabled || !config.channelId) return;

        const channel = member.guild.channels.cache.get(config.channelId);
        if (!channel?.isTextBased() || !channel.permissionsFor(member.client.user)?.has('SendMessages')) {
            Logger.warn(`No se puede enviar salida: canal inválido o sin permisos en ${member.guild.id}`);
            return;
        }

        try {
            await channel.send(await this._buildLeavePayload(config, member, config.channelId));

            Logger.info(`👋 Leave enviado para ${member.user.tag} en ${member.guild.name}`);
        } catch (error) {
            Logger.error(`❌ Error enviando salida: ${error.message}`, {
                guildId: member.guild.id,
                channelId: config.channelId,
            });
        }
    },

    // ─────────────────────────────────────────
    // TEST (previsualización)
    // ─────────────────────────────────────────

    /**
     * Envía una previsualización de bienvenida usando al ejecutor como miembro simulado.
     */
    async testWelcome(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const config = await welcomeRepo.get(interaction.guild.id);
        if (!config) {
            return interaction.editReply({
                content: '⚠️ No existe configuración de bienvenida. Usa `/welcome channel` primero.',
            });
        }
        if (!config.enabled) {
            return interaction.editReply({
                content: '⚠️ El sistema está **desactivado**. Actívalo con `/welcome enable`.',
            });
        }
        if (!config.channelId) {
            return interaction.editReply({ content: '⚠️ No hay canal configurado. Usa `/welcome channel`.' });
        }

        const channel = interaction.guild.channels.cache.get(config.channelId);
        if (!channel?.isTextBased() || !channel.permissionsFor(interaction.client.user)?.has('SendMessages')) {
            return interaction.editReply({ content: '❌ No puedo escribir en el canal configurado.' });
        }

        try {
            const payload = await this._buildPayload(config, interaction.member, config.channelId);
            await channel.send(payload);
            Logger.info(`✅ [TEST] Welcome simulado en ${interaction.guild.name} por ${interaction.user.tag}`);
            return interaction.editReply({ content: `✅ **Prueba enviada** en ${channel}` });
        } catch (error) {
            Logger.error(`[TEST] Error enviando welcome: ${error.message}`);
            return interaction.editReply({ content: `❌ **Error al enviar la prueba:** \`${error.message}\`` });
        }
    },

    /**
     * Envía una previsualización de salida usando al ejecutor como miembro simulado.
     */
    async testLeave(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const config = await welcomeRepo.getLeave(interaction.guild.id);
        if (!config) {
            return interaction.editReply({
                content: '⚠️ No existe configuración de salidas. Usa `/goodbye channel` primero.',
            });
        }
        if (!config.enabled) {
            return interaction.editReply({
                content: '⚠️ El sistema está **desactivado**. Actívalo con `/goodbye enable`.',
            });
        }
        if (!config.channelId) {
            return interaction.editReply({ content: '⚠️ No hay canal configurado. Usa `/goodbye channel`.' });
        }

        const channel = interaction.guild.channels.cache.get(config.channelId);
        if (!channel?.isTextBased() || !channel.permissionsFor(interaction.client.user)?.has('SendMessages')) {
            return interaction.editReply({ content: '❌ No puedo escribir en el canal configurado.' });
        }

        try {
            const payload = await this._buildLeavePayload(config, interaction.member, config.channelId);
            await channel.send(payload);
            Logger.info(`✅ [TEST] Leave simulado en ${interaction.guild.name} por ${interaction.user.tag}`);
            return interaction.editReply({ content: `✅ **Prueba enviada** en ${channel}` });
        } catch (error) {
            Logger.error(`[TEST] Error enviando leave: ${error.message}`);
            return interaction.editReply({ content: `❌ **Error al enviar la prueba:** \`${error.message}\`` });
        }
    },

    /**
     * Payload de salida reutilizable (para handleMemberLeave y test).
     * @private
     */
    async _buildLeavePayload(config, member, channelId) {
        const rawMessage = config.message ?? '👋 {username} salió del servidor. Ahora somos {memberCount}.';
        const text = processPlaceholders(rawMessage, member, { channelId });
        const resolve = (value: string) => processPlaceholders(value, member, { channelId });
        const image = await this._renderImage(config.template, member, resolve);
        return applyTemplate(this._classicLeave(config, member, text), config.template, resolve, image);
    },

    /** @private Texto o embed clásico de salida. */
    _classicLeave(config, member, text) {
        if (!config.embedEnabled) {
            return { content: text };
        }

        const embed = new EmbedBuilder()
            .setDescription(text)
            .setColor(config.embedColor ?? '#F87171')
            .setTimestamp()
            .setFooter({ text: processPlaceholders(config.embedFooter ?? 'Bot desarrollado con ❤️', member) });

        if (config.embedTitle) embed.setTitle(processPlaceholders(config.embedTitle, member));
        if (config.embedImageUrl) embed.setImage(config.embedImageUrl);
        embed.setThumbnail(config.embedThumbnailUrl ?? member.user.displayAvatarURL({ size: 256 }));

        return { embeds: [embed] };
    },

    // ─────────────────────────────────────────
    // COMANDOS: WELCOME
    // ─────────────────────────────────────────

    async enable(interaction) {
        await welcomeRepo.toggle(interaction.guild.id, true);
        return interaction.reply({
            content: '✅ **Sistema de bienvenida activado**\nLos nuevos miembros recibirán un mensaje de bienvenida.',
            flags: MessageFlags.Ephemeral,
        });
    },

    async disable(interaction) {
        await welcomeRepo.toggle(interaction.guild.id, false);
        return interaction.reply({
            content: '❌ **Sistema de bienvenida desactivado**',
            flags: MessageFlags.Ephemeral,
        });
    },

    async setChannel(interaction) {
        const channel = interaction.options.getChannel('channel');

        if (!channel?.isTextBased()) {
            return interaction.reply({
                content: '⚠️ Debes seleccionar un canal de texto válido.',
                flags: MessageFlags.Ephemeral,
            });
        }

        const permissions = channel.permissionsFor(interaction.client.user);
        if (!permissions?.has('SendMessages')) {
            return interaction.reply({
                content: '❌ No tengo permisos para enviar mensajes en ese canal.',
                flags: MessageFlags.Ephemeral,
            });
        }

        await welcomeRepo.setChannel(interaction.guild.id, channel.id);

        return interaction.reply({
            content: `📍 **Canal configurado:** ${channel}\nLos mensajes de bienvenida se enviarán aquí.`,
            flags: MessageFlags.Ephemeral,
        });
    },

    async setMessage(interaction) {
        const text = interaction.options.getString('text');

        if (text.length < 3) {
            return interaction.reply({
                content: '⚠️ El mensaje debe tener al menos 3 caracteres.',
                flags: MessageFlags.Ephemeral,
            });
        }

        await welcomeRepo.setMessage(interaction.guild.id, text);

        return interaction.reply({
            content:
                '💬 **Mensaje actualizado**\nUsa placeholders como `{user}`, `{guild}`, `{memberCount}`... Usa `/welcome placeholders` para ver todos.',
            flags: MessageFlags.Ephemeral,
        });
    },

    async setEmbedEnabled(interaction) {
        const enabled = interaction.options.getBoolean('enabled');
        await welcomeRepo.setEmbedEnabled(interaction.guild.id, enabled);

        return interaction.reply({
            content: `🎨 **Embeds ${enabled ? 'activados' : 'desactivados'}**\nLos mensajes de bienvenida usarán ${enabled ? 'embeds' : 'texto plano'}.`,
            flags: MessageFlags.Ephemeral,
        });
    },

    async setEmbedColor(interaction) {
        const color = interaction.options.getString('color');

        if (!/^#([0-9A-F]{3}){1,2}$/i.test(color)) {
            return interaction.reply({
                content: '⚠️ El color debe estar en formato hexadecimal (ej: `#7C5CFF`).',
                flags: MessageFlags.Ephemeral,
            });
        }

        await welcomeRepo.setEmbedColor(interaction.guild.id, color);

        return interaction.reply({ content: `🎨 **Color actualizado:** \`${color}\``, flags: MessageFlags.Ephemeral });
    },

    /**
     * Actualización unificada de estilo del embed (título, imagen, miniatura, footer)
     */
    async updateStyle(interaction, { scope }) {
        const updateFn = scope === 'leave' ? welcomeRepo.updateLeave : welcomeRepo.updateWelcome;
        const data: Record<string, unknown> = {};

        const title = interaction.options.getString('titulo');
        const image = interaction.options.getString('imagen');
        const thumbnail = interaction.options.getString('miniatura');
        const footer = interaction.options.getString('pie');

        // Valor especial "quitar" limpia el campo
        if (title !== null) data.embedTitle = title === 'quitar' ? null : title;
        if (image !== null) data.embedImageUrl = image === 'quitar' ? null : image;
        if (thumbnail !== null) data.embedThumbnailUrl = thumbnail === 'quitar' ? null : thumbnail;
        if (footer !== null) data.embedFooter = footer === 'quitar' ? null : footer;

        if (Object.keys(data).length === 0) {
            return interaction.reply({
                content:
                    '⚠️ Especifica al menos un campo (`titulo`, `imagen`, `miniatura`, `pie`). Usa `quitar` para limpiar un campo.',
                flags: MessageFlags.Ephemeral,
            });
        }

        // Validar URLs
        for (const key of ['embedImageUrl', 'embedThumbnailUrl']) {
            const v = data[key] as string;
            if (v && !/^https?:\/\/.+/i.test(v)) {
                return interaction.reply({
                    content: `⚠️ La URL de imagen/miniatura debe empezar por \`http://\` o \`https://\`.`,
                    flags: MessageFlags.Ephemeral,
                });
            }
        }

        await updateFn(interaction.guild.id, data);

        return interaction.reply({
            content: '🎨 **Estilo actualizado.** Usa `/welcome test` (o `/goodbye test`) para previsualizar.',
            flags: MessageFlags.Ephemeral,
        });
    },

    /**
     * Configura el DM de bienvenida
     */
    async setDm(interaction) {
        const enabled = interaction.options.getBoolean('activo');
        const message = interaction.options.getString('mensaje');

        const data: Record<string, unknown> = { dmEnabled: enabled };
        if (message !== null) data.dmMessage = message;

        if (enabled && !message) {
            const current = await welcomeRepo.get(interaction.guild.id);
            if (!current?.dmMessage) {
                data.dmMessage = '¡Bienvenido/a a {guild}, {user}! 🎉 Lee las reglas en {channel}.';
            }
        }

        await welcomeRepo.updateWelcome(interaction.guild.id, data);

        return interaction.reply({
            content: enabled
                ? `✉️ **DM de bienvenida activado.**\n${data.dmMessage ? `Mensaje: \`${data.dmMessage}\`` : 'Se mantiene el mensaje configurado.'}`
                : '✉️ **DM de bienvenida desactivado.**',
            flags: MessageFlags.Ephemeral,
        });
    },

    /**
     * Configura el autorol de bienvenida
     */
    async setAutorole(interaction) {
        const role = interaction.options.getRole('rol');

        if (role.id === interaction.guild.id) {
            return interaction.reply({
                content: '⚠️ No puedes usar @everyone como autorol.',
                flags: MessageFlags.Ephemeral,
            });
        }
        if (role.managed) {
            return interaction.reply({
                content: '⚠️ Ese rol está gestionado por una integración y no puedo asignarlo.',
                flags: MessageFlags.Ephemeral,
            });
        }
        if (role.position >= interaction.guild.members.me.roles.highest.position) {
            return interaction.reply({
                content: '⚠️ Ese rol está por encima de mi rol más alto; no puedo asignarlo.',
                flags: MessageFlags.Ephemeral,
            });
        }

        await welcomeRepo.updateWelcome(interaction.guild.id, { autoRoleId: role.id });

        return interaction.reply({
            content: `🎭 **Autorol configurado:** ${role}\nSe asignará automáticamente a cada nuevo miembro.`,
            flags: MessageFlags.Ephemeral,
        });
    },

    async clearAutorole(interaction) {
        await welcomeRepo.updateWelcome(interaction.guild.id, { autoRoleId: null });
        return interaction.reply({ content: '🎭 **Autorol eliminado.**', flags: MessageFlags.Ephemeral });
    },

    async showConfig(interaction) {
        const config = await welcomeRepo.get(interaction.guild.id);

        if (!config || !config.enabled) {
            return interaction.reply({
                content: 'ℹ️ El sistema de bienvenida está **desactivado**.\nUsa `/welcome enable` para activarlo.',
                flags: MessageFlags.Ephemeral,
            });
        }

        const channel = interaction.guild.channels.cache.get(config.channelId);
        const autoRole = config.autoRoleId ? interaction.guild.roles.cache.get(config.autoRoleId) : null;

        const embed = new EmbedBuilder()
            .setTitle('⚙️ Configuración de Bienvenida')
            .addFields(
                { name: '📢 Estado', value: config.enabled ? '✅ Activado' : '❌ Desactivado', inline: true },
                { name: '📍 Canal', value: channel?.toString() ?? 'No configurado', inline: true },
                { name: '🎨 Embeds', value: config.embedEnabled ? '✅ Activados' : '❌ Desactivados', inline: true },
                { name: '🎨 Color', value: `\`${config.embedColor ?? '#7C5CFF'}\``, inline: true },
                { name: '🖼️ Imagen', value: config.embedImageUrl ? 'Configurada' : 'No', inline: true },
                { name: '✉️ DM', value: config.dmEnabled ? '✅ Activado' : '❌ Desactivado', inline: true },
                { name: '🎭 Autorol', value: autoRole?.toString() ?? 'No configurado', inline: true },
            )
            .setColor(config.embedColor ?? '#7C5CFF')
            .setTimestamp();

        if (config.message) {
            embed.addFields({
                name: '💬 Mensaje personalizado',
                value: `\`\`\`${config.message.slice(0, 900)}\`\`\``,
                inline: false,
            });
        }
        if (config.dmEnabled && config.dmMessage) {
            embed.addFields({
                name: '✉️ Mensaje DM',
                value: `\`\`\`${config.dmMessage.slice(0, 900)}\`\`\``,
                inline: false,
            });
        }

        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    },

    /**
     * Lista los placeholders disponibles
     */
    async showPlaceholders(interaction) {
        const items = listPlaceholders();
        const lines = items.map((p) => `\`${p.name}\` — ${p.description}`);

        return interaction.reply({
            embeds: [
                {
                    title: '🧩 Placeholders disponibles',
                    description: lines.join('\n'),
                    color: 0x7c5cff,
                    footer: { text: 'Úsalos en el mensaje de bienvenida, salida o DM' },
                },
            ],
            flags: MessageFlags.Ephemeral,
        });
    },

    // ─────────────────────────────────────────
    // COMANDOS: LEAVE (GOODBYE)
    // ─────────────────────────────────────────

    async enableLeave(interaction) {
        await welcomeRepo.toggleLeave(interaction.guild.id, true);
        return interaction.reply({
            content: '✅ **Sistema de salidas activado**\nSe anunciará cuando un miembro abandone el servidor.',
            flags: MessageFlags.Ephemeral,
        });
    },

    async disableLeave(interaction) {
        await welcomeRepo.toggleLeave(interaction.guild.id, false);
        return interaction.reply({
            content: '❌ **Sistema de salidas desactivado**',
            flags: MessageFlags.Ephemeral,
        });
    },

    async setLeaveChannel(interaction) {
        const channel = interaction.options.getChannel('channel');

        if (!channel?.isTextBased()) {
            return interaction.reply({
                content: '⚠️ Debes seleccionar un canal de texto válido.',
                flags: MessageFlags.Ephemeral,
            });
        }

        const permissions = channel.permissionsFor(interaction.client.user);
        if (!permissions?.has('SendMessages')) {
            return interaction.reply({
                content: '❌ No tengo permisos para enviar mensajes en ese canal.',
                flags: MessageFlags.Ephemeral,
            });
        }

        await welcomeRepo.setLeaveChannel(interaction.guild.id, channel.id);

        return interaction.reply({
            content: `📍 **Canal de salidas configurado:** ${channel}`,
            flags: MessageFlags.Ephemeral,
        });
    },

    async setLeaveMessage(interaction) {
        const text = interaction.options.getString('text');

        if (text.length < 3) {
            return interaction.reply({
                content: '⚠️ El mensaje debe tener al menos 3 caracteres.',
                flags: MessageFlags.Ephemeral,
            });
        }

        await welcomeRepo.setLeaveMessage(interaction.guild.id, text);

        return interaction.reply({
            content:
                '💬 **Mensaje de salida actualizado.** Usa `/goodbye placeholders` para ver los placeholders disponibles.',
            flags: MessageFlags.Ephemeral,
        });
    },

    async setLeaveEmbedEnabled(interaction) {
        const enabled = interaction.options.getBoolean('enabled');
        await welcomeRepo.setLeaveEmbedEnabled(interaction.guild.id, enabled);

        return interaction.reply({
            content: `🎨 **Embeds ${enabled ? 'activados' : 'desactivados'}** para las salidas.`,
            flags: MessageFlags.Ephemeral,
        });
    },

    async setLeaveEmbedColor(interaction) {
        const color = interaction.options.getString('color');

        if (!/^#([0-9A-F]{3}){1,2}$/i.test(color)) {
            return interaction.reply({
                content: '⚠️ El color debe estar en formato hexadecimal (ej: `#F87171`).',
                flags: MessageFlags.Ephemeral,
            });
        }

        await welcomeRepo.setLeaveEmbedColor(interaction.guild.id, color);

        return interaction.reply({
            content: `🎨 **Color de salidas actualizado:** \`${color}\``,
            flags: MessageFlags.Ephemeral,
        });
    },

    async showLeaveConfig(interaction) {
        const config = await welcomeRepo.getLeave(interaction.guild.id);

        if (!config || !config.enabled) {
            return interaction.reply({
                content: 'ℹ️ El sistema de salidas está **desactivado**.\nUsa `/goodbye enable` para activarlo.',
                flags: MessageFlags.Ephemeral,
            });
        }

        const channel = interaction.guild.channels.cache.get(config.channelId);

        const embed = new EmbedBuilder()
            .setTitle('⚙️ Configuración de Salidas')
            .addFields(
                { name: '📢 Estado', value: config.enabled ? '✅ Activado' : '❌ Desactivado', inline: true },
                { name: '📍 Canal', value: channel?.toString() ?? 'No configurado', inline: true },
                { name: '🎨 Embeds', value: config.embedEnabled ? '✅ Activados' : '❌ Desactivados', inline: true },
                { name: '🎨 Color', value: `\`${config.embedColor ?? '#F87171'}\``, inline: true },
                { name: '🖼️ Imagen', value: config.embedImageUrl ? 'Configurada' : 'No', inline: true },
            )
            .setColor(config.embedColor ?? '#F87171')
            .setTimestamp();

        if (config.message) {
            embed.addFields({
                name: '💬 Mensaje personalizado',
                value: `\`\`\`${config.message.slice(0, 900)}\`\`\``,
                inline: false,
            });
        }

        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    },
};
