/**
 * loggerService.js
 * Servicio central del sistema de logging.
 * Maneja comandos slash, construcción de payloads y despacho de logs.
 */

"use strict";

const { EmbedBuilder, PermissionsBitField } = require("discord.js");
const loggerRepo = require("../repositories/loggerRepository");
const Logger = require("../utils/logger");
const {
  VALID_EVENTS,
  CATEGORY_COLORS,
  EVENT_MAP,
} = require("../constants/logEvents");

const EPHEMERAL = 1 << 6;

// ---------------------------------------------------------------------------
// Helpers internos
// ---------------------------------------------------------------------------

function _canSend(guild, channel) {
  const me = guild.members.me;
  return (
    me &&
    channel.permissionsFor(me)?.has(PermissionsBitField.Flags.SendMessages)
  );
}

function _categoryColor(event) {
  const meta = EVENT_MAP[event];
  return meta ? (CATEGORY_COLORS[meta.category] ?? "#2B2D31") : "#2B2D31";
}

function _truncate(text, max = 1024) {
  if (!text) return "`[vacío]`";
  return text.length > max ? `${text.slice(0, max - 3)  }...` : text;
}

function _tag(user) {
  if (!user) return "Desconocido";
  return user.tag ?? user.username ?? `<@${user.id}>`;
}

// ---------------------------------------------------------------------------
// Comando /logger
// ---------------------------------------------------------------------------

module.exports = {
  // ── /logger enable ────────────────────────────────────────────────────────

  async enable(interaction) {
    await loggerRepo.toggleGlobal(interaction.guild.id, true);
    return interaction.reply({
      content: "🟢 **Sistema de logs activado** para este servidor.",
      flags: EPHEMERAL,
    });
  },

  // ── /logger disable ───────────────────────────────────────────────────────

  async disable(interaction) {
    await loggerRepo.toggleGlobal(interaction.guild.id, false);
    return interaction.reply({
      content: "🔴 **Sistema de logs desactivado** para este servidor.",
      flags: EPHEMERAL,
    });
  },

  // ── /logger set ───────────────────────────────────────────────────────────

  async setConfig(interaction) {
    const event = interaction.options.getString("event");
    const channel = interaction.options.getChannel("channel");
    const useEmbed = interaction.options.getBoolean("embed") ?? true;
    const color =
      interaction.options.getString("color") ?? _categoryColor(event);

    if (!VALID_EVENTS.includes(event))
      return interaction.reply({
        content: "❌ Evento inválido.",
        flags: EPHEMERAL,
      });

    if (!channel?.isTextBased())
      return interaction.reply({
        content: "⚠️ Debe ser un canal de texto.",
        flags: EPHEMERAL,
      });

    if (!_canSend(interaction.guild, channel))
      return interaction.reply({
        content: "❌ No tengo permisos de `SendMessages` en ese canal.",
        flags: EPHEMERAL,
      });

    // Validar color HEX
    if (color && !/^#[0-9A-Fa-f]{6}$/.test(color))
      return interaction.reply({
        content: "❌ Color inválido. Usa formato HEX: `#RRGGBB`",
        flags: EPHEMERAL,
      });

    await loggerRepo.upsertConfig(interaction.guild.id, event, {
      channelId: channel.id,
      enabled: true,
      useEmbed,
      color,
    });

    const meta = EVENT_MAP[event];
    return interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setTitle("✅ Evento configurado")
          .setColor(color)
          .addFields(
            {
              name: "📌 Evento",
              value: `${meta?.name ?? event}`,
              inline: true,
            },
            { name: "📍 Canal", value: `${channel}`, inline: true },
            {
              name: "🎨 Embed",
              value: useEmbed ? "✅ Sí" : "❌ No",
              inline: true,
            },
            { name: "🖌️ Color", value: `\`${color}\``, inline: true },
          )
          .setTimestamp(),
      ],
      flags: EPHEMERAL,
    });
  },

  // ── /logger toggle ────────────────────────────────────────────────────────

  async toggleEvent(interaction) {
    const event = interaction.options.getString("event");
    const enabled = interaction.options.getBoolean("enabled");

    try {
      await loggerRepo.toggleEvent(interaction.guild.id, event, enabled);
      return interaction.reply({
        content: `${enabled ? "🟢" : "🔴"} Evento **${event}** ${enabled ? "activado" : "desactivado"}.`,
        flags: EPHEMERAL,
      });
    } catch (err) {
      return interaction.reply({
        content: `❌ ${err.message}`,
        flags: EPHEMERAL,
      });
    }
  },

  // ── /logger remove ────────────────────────────────────────────────────────

  async removeConfig(interaction) {
    const event = interaction.options.getString("event");
    await loggerRepo.deleteConfig(interaction.guild.id, event);
    return interaction.reply({
      content: `🗑️ Configuración de **${event}** eliminada.`,
      flags: EPHEMERAL,
    });
  },

  // ── /logger reset ─────────────────────────────────────────────────────────

  async resetAll(interaction) {
    await loggerRepo.resetAllConfigs(interaction.guild.id);
    return interaction.reply({
      content:
        "♻️ **Reset completo.** Toda la configuración de logs fue eliminada.",
      flags: EPHEMERAL,
    });
  },

  // ── /logger view ──────────────────────────────────────────────────────────

  async viewConfig(interaction) {
    const settings = await loggerRepo.getSettings(interaction.guild.id);

    if (!settings) {
      return interaction.reply({
        content:
          "ℹ️ El sistema nunca fue configurado. Usa `/logger enable` para empezar.",
        flags: EPHEMERAL,
      });
    }

    const configs = await loggerRepo.getAllConfigs(interaction.guild.id);

    const embed = new EmbedBuilder()
      .setTitle("📋 Configuración del Sistema de Logs")
      .setColor(settings.enabled ? "#57F287" : "#ED4245")
      .setDescription(
        `**Estado global:** ${settings.enabled ? "🟢 Activo" : "🔴 Inactivo"}\n` +
          `**Ignorar bots:** ${settings.ignoreBots ? "✅" : "❌"}\n` +
          `**Eventos configurados:** ${configs.length}`,
      )
      .setTimestamp();

    if (configs.length === 0) {
      embed.addFields({
        name: "⚠️ Sin eventos",
        value: "Usa `/logger set` para configurar eventos.",
      });
    } else {
      // Agrupar por categoría
      const grouped = {};
      for (const c of configs) {
        const meta = EVENT_MAP[c.event];
        const cat = meta?.category ?? "otros";
        if (!grouped[cat]) grouped[cat] = [];
        grouped[cat].push(c);
      }

      for (const [cat, list] of Object.entries(grouped)) {
        const lines = list
          .map(
            (c) =>
              `${c.enabled ? "🟢" : "🔴"} **${c.event}** → <#${c.channelId}> ` +
              `${c.useEmbed ? "📦" : "📝"} \`${c.color ?? "#2B2D31"}\``,
          )
          .join("\n");

        embed.addFields({ name: `📁 ${cat.toUpperCase()}`, value: lines });
      }
    }

    return interaction.reply({ embeds: [embed], flags: EPHEMERAL });
  },

  // ── /logger test ──────────────────────────────────────────────────────────

  async test(interaction) {
    const event = interaction.options.getString("event");
    await interaction.deferReply({ flags: EPHEMERAL });

    const mockData = {
      user: interaction.user.tag,
      userId: interaction.user.id,
      channel: `<#${interaction.channelId}>`,
      channelId: interaction.channelId,
      content: "Este es un mensaje de prueba del sistema de logs.",
      attachments: null,
      avatar: interaction.user.displayAvatarURL(),
      guild: interaction.guild.name,
    };

    try {
      const targets = event === "ALL" ? VALID_EVENTS : [event];

      for (const ev of targets) {
        const payload = this._buildEventPayload(ev, mockData);
        await this.dispatchLog(interaction.guild, ev, payload);
      }

      return interaction.editReply(
        event === "ALL"
          ? `✅ Tests enviados para **${VALID_EVENTS.length}** eventos.`
          : `✅ Test enviado para **${event}**.`,
      );
    } catch (err) {
      Logger.error(`[test] ${err.message}`);
      return interaction.editReply(`❌ Error: \`${err.message}\``);
    }
  },

  // ---------------------------------------------------------------------------
  // Construcción de payloads por evento
  // ---------------------------------------------------------------------------

  /**
   * Construye el payload de log según el tipo de evento.
   * Cada evento tiene su propio formato y campos.
   *
   * @param {string} event  - Nombre del evento (LogEvent enum)
   * @param {object} data   - Datos crudos del evento
   * @returns {LogPayload}
   */
  _buildEventPayload(event, data) {
    switch (event) {
      // ── Mensajes ────────────────────────────────────────────────────────────

      case "MESSAGE_DELETE":
        return {
          title: "🗑️ Mensaje Eliminado",
          description:
            `**👤 Autor:** ${data.user ?? "Desconocido"}\n` +
            `**📍 Canal:** ${data.channel}\n` +
            `**🆔 ID Mensaje:** \`${data.messageId ?? data.id}\``,
          fields: [
            { name: "💬 Contenido", value: _truncate(data.content, 1024) },
            ...(data.attachments
              ? [
                  {
                    name: "📎 Archivos adjuntos",
                    value: _truncate(data.attachments),
                  },
                ]
              : []),
          ],
          thumbnail: data.avatar,
          timestamp: new Date(),
        };

      case "MESSAGE_EDIT":
        return {
          title: "✏️ Mensaje Editado",
          description:
            `**👤 Autor:** ${data.user}\n` +
            `**📍 Canal:** ${data.channel}\n` +
            `**🔗 Link:** ${data.messageUrl ?? "[no disponible]"}`,
          fields: [
            {
              name: "📄 Contenido anterior",
              value: _truncate(data.oldContent, 1020),
            },
            {
              name: "📝 Contenido nuevo",
              value: _truncate(data.newContent, 1020),
            },
          ],
          thumbnail: data.avatar,
          timestamp: new Date(),
        };

      case "MESSAGE_BULK_DELETE":
        return {
          title: "🗃️ Borrado Masivo de Mensajes",
          description:
            `**📍 Canal:** ${data.channel}\n` +
            `**🗑️ Mensajes borrados:** ${data.count ?? "?"}`,
          timestamp: new Date(),
        };

      // ── Miembros ────────────────────────────────────────────────────────────

      case "MEMBER_JOIN":
        return {
          title: "👤 Nuevo Miembro",
          description:
            `**${data.user}** se unió al servidor.\n` +
            `**🆔 ID:** \`${data.userId}\`\n` +
            `**📅 Cuenta creada:** ${data.accountAge ?? "Desconocido"}`,
          thumbnail: data.avatar,
          footer: `Miembro #${data.memberCount ?? "?"}`,
          timestamp: new Date(),
        };

      case "MEMBER_LEAVE":
        return {
          title: "👋 Miembro Salió",
          description:
            `**${data.user}** abandonó el servidor.\n` +
            `**🆔 ID:** \`${data.userId}\``,
          fields: data.roles?.length
            ? [{ name: "🏷️ Roles que tenía", value: data.roles.join(", ") }]
            : [],
          thumbnail: data.avatar,
          timestamp: new Date(),
        };

      case "MEMBER_BAN":
  return {
    title: "🔨 Usuario Baneado",
    description:
      `**👤 Usuario:** ${data.user}\n` +
      `**🆔 ID:** \`${data.userId}\`\n` +
      `**🔨 Moderador:** ${data.executor}\n` +
      `**📌 ID Moderador:** \`${data.executorId ?? "Desconocido"}\`\n` +
      `**📝 Razón:** ${data.reason}`,
    thumbnail: data.avatar,
    timestamp: new Date(),
  };
case "MEMBER_UNBAN":
  return {
    title: "✅ Usuario Desbaneado",
    description:
      `**👤 Usuario:** ${data.user}\n` +
      `**🆔 ID:** \`${data.userId}\`\n` +
      `**🔓 Moderador:** ${data.executor ?? "Desconocido"}\n` +
      `**📌 ID Moderador:** \`${data.executorId ?? "Desconocido"}\`\n` +
      `**📝 Razón:** ${data.reason ?? "No especificada"}`,
    thumbnail: data.avatar,
    timestamp: new Date(),
  };

      case "MEMBER_KICK":
        return {
          title: "🥾 Miembro Expulsado",
          description:
            `**Usuario:** ${data.user}\n` +
            `**🆔 ID:** \`${data.userId}\`\n` +
            `**👮 Moderador:** ${data.moderator ?? "Desconocido"}\n` +
            `**📋 Razón:** ${data.reason ?? "Sin razón especificada"}`,
          thumbnail: data.avatar,
          timestamp: new Date(),
        };

      case "MEMBER_TIMEOUT":
        return {
          title: "⏱️ Miembro Silenciado",
          description:
            `**Usuario:** ${data.user}\n` +
            `**🆔 ID:** \`${data.userId}\`\n` +
            `**👮 Moderador:** ${data.moderator ?? "Desconocido"}\n` +
            `**⏳ Duración:** ${data.duration ?? "Desconocida"}\n` +
            `**📋 Razón:** ${data.reason ?? "Sin razón"}`,
          thumbnail: data.avatar,
          timestamp: new Date(),
        };

      case "MEMBER_ROLE_UPDATE":
        return {
          title: "🏷️ Roles Actualizados",
          description:
            `**Usuario:** ${data.user}\n**🆔 ID:** \`${data.userId}\``,
          fields: [
            ...(data.rolesAdded?.length
              ? [
                  {
                    name: "✅ Roles añadidos",
                    value: data.rolesAdded.join(", "),
                  },
                ]
              : []),
            ...(data.rolesRemoved?.length
              ? [
                  {
                    name: "❌ Roles removidos",
                    value: data.rolesRemoved.join(", "),
                  },
                ]
              : []),
          ],
          thumbnail: data.avatar,
          timestamp: new Date(),
        };

      case "MEMBER_NICKNAME_UPDATE":
        return {
          title: "📝 Apodo Cambiado",
          description:
            `**Usuario:** ${data.user}\n**🆔 ID:** \`${data.userId}\``,
          fields: [
            {
              name: "📛 Apodo anterior",
              value: data.oldNick ?? "`[sin apodo]`",
              inline: true,
            },
            {
              name: "✏️ Apodo nuevo",
              value: data.newNick ?? "`[sin apodo]`",
              inline: true,
            },
          ],
          thumbnail: data.avatar,
          timestamp: new Date(),
        };

      // ── Roles ────────────────────────────────────────────────────────────────

      case "ROLE_CREATE":
        return {
          title: "🛡️ Rol Creado",
          description: `**Nombre:** ${data.roleName}\n**🆔 ID:** \`${data.roleId}\``,
          fields: [
            {
              name: "🎨 Color",
              value: data.roleColor ?? "Sin color",
              inline: true,
            },
            {
              name: "📌 Posición",
              value: `${data.rolePosition ?? "?"}`,
              inline: true,
            },
            {
              name: "🔔 Mencionar",
              value: data.mentionable ? "✅" : "❌",
              inline: true,
            },
          ],
          timestamp: new Date(),
        };

      case "ROLE_DELETE":
        return {
          title: "🗑️ Rol Eliminado",
          description: `**Nombre:** ${data.roleName}\n**🆔 ID:** \`${data.roleId}\``,
          timestamp: new Date(),
        };

      case "ROLE_UPDATE":
        return {
          title: "✏️ Rol Editado",
          description: `**Nombre:** ${data.roleName}\n**🆔 ID:** \`${data.roleId}\``,
          fields: data.changes ?? [],
          timestamp: new Date(),
        };

      // ── Canales ──────────────────────────────────────────────────────────────

      case "CHANNEL_CREATE":
        return {
          title: "📢 Canal Creado",
          description:
            `**📍 Canal:** ${data.channel}\n` +
            `**🆔 ID:** \`${data.channelId}\`\n` +
            `**📂 Tipo:** ${data.channelType}\n` +
            `**🗂️ Categoría:** ${data.category ?? "Sin categoría"}\n` +
            `**👤 Creado por:** ${data.executor}\n` +
            `**🔐 Visibilidad:** ${data.visibility}\n${ 
            data.topic ? `**📝 Tema:** ${data.topic}\n` : "" 
            }${data.userLimit ? `**👥 Límite:** ${data.userLimit}\n` : "" 
            }${data.bitrate ? `**🎚️ Bitrate:** ${data.bitrate}\n` : "" 
            }**🕒 Creado:** <t:${data.createdAt}:R>`,
          timestamp: new Date(),
        };

      case "CHANNEL_DELETE":
        return {
          title: "📉 Canal Eliminado",
          description:
            `**📛 Nombre:** #${data.channelName}\n` +
            `**🆔 ID:** \`${data.channelId}\`\n` +
            `**📂 Tipo:** ${data.channelType}\n` +
            `**🗂️ Categoría:** ${data.category ?? "Sin categoría"}\n` +
            `**👤 Eliminado por:** ${data.executor}\n` +
            `**🕒 Eliminado:** <t:${data.createdAt}:R>`,
          timestamp: new Date(),
        };

      case "CHANNEL_UPDATE":
        return {
          title: "🔧 Canal Editado",
          description:
            `**📍 Canal:** <#${data.channelId}>\n` +
            `**🆔 ID:** \`${data.channelId}\`\n` +
            `**👤 Modificado por:** ${data.executor}\n` +
            `**🕒 Actualizado:** <t:${data.updatedAt}:R>`,
          fields: data.changes,
          timestamp: new Date(),
        };

      // ── Voz ──────────────────────────────────────────────────────────────────

      case "VOICE_JOIN":
        return {
          title: "🔊 Entró a Canal de Voz",
          description:
            `**👤 Usuario:** ${data.user}\n` +
            `**📍 Canal:** ${data.channel}\n` +
            `**👥 Usuarios en canal:** ${data.userCount}`,
            thumbnail: data.avatar,
          footer: "Sistema de Voz",
          timestamp: new Date(),
        };
      case "VOICE_LEAVE":
        return {
          title: "🔇 Salió de Canal de Voz",
          description:
            `**👤 Usuario:** ${data.user}\n` +
            `**📍 Canal:** ${data.channel}\n` +
            `**👥 Usuarios restantes:** ${data.userCount}`,
          thumbnail: data.avatar,
          footer: "Sistema de Voz",
          timestamp: new Date(),
        };
      case "VOICE_MOVE":
  return {
    title: "🔀 Movido entre Canales de Voz",
    description: `**👤 Usuario:** ${data.user}`,
    fields: [
      {
        name: "📤 Canal anterior",
        value: `${data.oldChannel} (${Number(data.oldCount ?? 0)} usuarios)`,
        inline: true,
      },
      {
        name: "📥 Canal nuevo",
        value: `${data.newChannel} (${Number(data.newCount ?? 0)} usuarios)`,
        inline: true,
      },
    ],
    thumbnail: data.avatar,
    timestamp: new Date(),
  };
      case "VOICE_UPDATE":
        return {
          title: "🎙️ Estado de Voz Actualizado",
          description:
            `**👤 Usuario:** ${data.user}\n` +
            `**📍 Canal:** ${data.channel}\n` +
            `**🕒 Actualizado:** <t:${data.createdAt}:R>`,
          fields: data.changes,
          thumbnail: data.avatar,
          timestamp: new Date(),
        };

      // ── Servidor ─────────────────────────────────────────────────────────────

    case "GUILD_UPDATE":
  return {
    title: "🏠 Servidor Actualizado",
    description:
      `**👤 Actualizado por:** ${data.executor ?? "Desconocido"}\n` +
      `**🆔 ID:** \`${data.guildId}\`\n` +
      `**🕒:** <t:${data.createdAt}:R>`,
    fields: data.changes?.length
      ? data.changes
      : [{ name: "Cambio", value: "Configuración modificada." }],
    thumbnail: data.icon,
    footer: "Sistema del Servidor",
    timestamp: new Date(),
  };

      case "EMOJI_CREATE":
  return {
    title: "😀 Emoji Creado",
    description:
      `**👤 Creado por:** ${data.executor ?? "Desconocido"}\n` +
      `**🏷️ Nombre:** \`:${data.emojiName}:\`\n` +
      `**🆔 ID:** \`${data.emojiId}\`\n` +
      `**🕒:** <t:${data.createdAt}:R>`,
    fields: [
      {
        name: "📦 Tipo",
        value: data.animated ? "Animado" : "Estático",
        inline: true,
      },
      {
        name: "🔗 Enlace",
        value: `[Ver emoji](${data.emojiUrl})`,
        inline: true,
      }
    ],
    thumbnail: data.emojiUrl,
    footer: "Sistema de Emojis",
    timestamp: new Date(),
  };

      case "EMOJI_DELETE":
  return {
    title: "🗑️ Emoji Eliminado",
    description:
      `**👤 Eliminado por:** ${data.executor ?? "Desconocido"}\n` +
      `**🏷️ Nombre:** \`:${data.emojiName}:\`\n` +
      `**🆔 ID:** \`${data.emojiId}\`\n` +
      `**🕒:** <t:${data.createdAt}:R>`,
    fields: [
      {
        name: "📦 Tipo",
        value: data.animated ? "Animado" : "Estático",
        inline: true,
      },
      {
        name: "🔗 Última URL",
        value: data.emojiUrl
          ? `[Ver emoji](${data.emojiUrl})`
          : "No disponible",
        inline: true,
      }
    ],
    thumbnail: data.emojiUrl ?? null,
    footer: "Sistema de Emojis",
    timestamp: new Date(),
  };

      case "INVITE_CREATE":
        return {
          title: "🔗 Invitación Creada",
          description:
            `**👤 Creador:** ${data.user}\n` +
            `**🔑 Código:** \`${data.inviteCode}\`\n` +
            `**📍 Canal:** ${data.channel}\n` +
            `**⏳ Expira:** ${data.expiresAt ?? "Nunca"}\n` +
            `**🔢 Usos máximos:** ${data.maxUses || "∞"}`,
          timestamp: new Date(),
        };

      case "INVITE_DELETE":
        return {
          title: "❌ Invitación Eliminada",
          description:
            `**🔑 Código:** \`${data.inviteCode}\`\n` +
            `**📍 Canal:** ${data.channel}`,
          timestamp: new Date(),
        };

      // ── Moderación ───────────────────────────────────────────────────────────

      case "AUTOMOD_ACTION":
        return {
          title: "🤖 AutoMod — Acción Ejecutada",
          description:
            `**👤 Usuario:** ${data.user}\n` +
            `**📍 Canal:** ${data.channel}\n` +
            `**📋 Regla:** ${data.ruleName ?? "Desconocida"}\n` +
            `**⚡ Acción:** ${data.action ?? "Desconocida"}`,
          fields: data.content
            ? [
                {
                  name: "💬 Contenido bloqueado",
                  value: _truncate(data.content, 512),
                },
              ]
            : [],
          timestamp: new Date(),
        };

      // ── Fallback ─────────────────────────────────────────────────────────────

      default:
        return {
          title: `📋 ${event}`,
          description: "Evento registrado.",
          timestamp: new Date(),
        };
    }
  },

  // ---------------------------------------------------------------------------
  // Despacho de logs al canal configurado
  // ---------------------------------------------------------------------------
  async setup(interaction) {
    await interaction.deferReply({ flags: 64 });

    const guild = interaction.guild;
    const channelOption = interaction.options.getChannel("channel");

    const channelsMap = {};

    // ── CASO 1: canal manual ─────────────────────────
    if (channelOption) {
      if (!channelOption.isTextBased()) {
        return interaction.editReply({
          content: "❌ Debe ser un canal de texto.",
        });
      }

      for (const event of VALID_EVENTS) {
        await loggerRepo.upsertConfig(guild.id, event, {
          channelId: channelOption.id,
          enabled: true,
          useEmbed: true,
          color: "#5865F2",
        });
      }

      return interaction.editReply({
        content: `✅ Todos los eventos configurados en ${channelOption}`,
      });
    }

    // ── CASO 2: auto crear canales ───────────────────
    const categories = {
      MESSAGE: "📝・logs-messages",
      MEMBER: "👤・logs-members",
      SERVER: "⚙️・logs-server",
      MODERATION: "🔨・logs-moderation",
    };

    for (const [key, name] of Object.entries(categories)) {
      const channel = await guild.channels.create({
        name,
        type: 0, // GUILD_TEXT
      });

      channelsMap[key] = channel;
    }

    // Mapear eventos a categorías
    for (const event of VALID_EVENTS) {
      let category = "SERVER";

      if (event.includes("MESSAGE")) category = "MESSAGE";
      else if (event.includes("MEMBER")) category = "MEMBER";
      else if (event.includes("BAN")) category = "MODERATION";
      else if (event.includes("ROLE")) category = "SERVER";

      const channel = channelsMap[category];

      await loggerRepo.upsertConfig(guild.id, event, {
        channelId: channel.id,
        enabled: true,
        useEmbed: true,
        color: "#5865F2",
      });
    }

    return interaction.editReply({
      content: "🚀 Sistema de logs configurado automáticamente.",
    });
  },
  /**
   * Envía un log al canal configurado para el evento dado.
   * Respeta la config de embed/texto plano y los permisos del bot.
   *
   * @param {Guild}  guild
   * @param {string} event
   * @param {object} payload
   */
  async dispatchLog(guild, event, payload) {
    try {
      const settings = await loggerRepo.getSettings(guild.id);
      if (!settings?.enabled) return;

      // Verificar si el canal/rol del usuario está en la lista de ignorados
      // (esto se complementa en los event handlers con datos del miembro)

      const config = await loggerRepo.getConfig(guild.id, event);
      if (!config?.enabled) return;

      const channel =
        guild.channels.cache.get(config.channelId) ??
        (await guild.channels.fetch(config.channelId).catch(() => null));

      if (!channel?.isTextBased()) return;
      if (!_canSend(guild, channel)) return;

      if (config.useEmbed) {
        const embed = new EmbedBuilder()
          .setTitle(payload.title || event)
          .setDescription(payload.description || "")
          .setColor(config.color || _categoryColor(event))
          .setTimestamp(payload.timestamp || new Date());

        if (payload.fields?.length) embed.addFields(payload.fields);
        if (payload.thumbnail) embed.setThumbnail(payload.thumbnail);
        if (payload.footer) embed.setFooter({ text: payload.footer });

        await channel.send({ embeds: [embed] });
      } else {
        let msg = "";
        if (payload.title) msg += `**${payload.title}**\n`;
        if (payload.description) msg += `${payload.description}\n`;
        if (payload.fields?.length) {
          msg += payload.fields
            .map((f) => `**${f.name}:** ${f.value}`)
            .join("\n");
        }
        if (msg.length > 2000) msg = `${msg.slice(0, 1997)  }...`;

        await channel.send({ content: msg || "*(evento sin datos)*" });
      }
    } catch (err) {
      Logger.error(`[dispatchLog] ${event}: ${err.message}`, {
        guildId: guild?.id,
      });
    }
  },
};
