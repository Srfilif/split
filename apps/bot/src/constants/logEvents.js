/**
 * constants/logEvents.js
 * Fuente única de verdad para los eventos de logging.
 * Sincronizado con el enum LogEvent de Prisma.
 */

'use strict';

const LOG_EVENTS = [
  // ── Mensajes ──────────────────────────────────────────────────────────────
  { name: '🗑️ Mensaje Eliminado',     value: 'MESSAGE_DELETE',         category: 'messages'    },
  { name: '✏️ Mensaje Editado',        value: 'MESSAGE_EDIT',           category: 'messages'    },
  { name: '🗃️ Borrado Masivo',         value: 'MESSAGE_BULK_DELETE',    category: 'messages'    },

  // ── Miembros ──────────────────────────────────────────────────────────────
  { name: '👤 Miembro Entró',          value: 'MEMBER_JOIN',            category: 'members'     },
  { name: '👋 Miembro Salió',          value: 'MEMBER_LEAVE',           category: 'members'     },
  { name: '🔨 Miembro Baneado',        value: 'MEMBER_BAN',             category: 'members'     },
  { name: '✅ Ban Revocado',           value: 'MEMBER_UNBAN',           category: 'members'     },
  { name: '🥾 Miembro Expulsado',      value: 'MEMBER_KICK',            category: 'members'     },
  { name: '⏱️ Miembro Silenciado',     value: 'MEMBER_TIMEOUT',         category: 'members'     },
  { name: '🏷️ Roles Actualizados',     value: 'MEMBER_ROLE_UPDATE',     category: 'members'     },
  { name: '📝 Apodo Cambiado',         value: 'MEMBER_NICKNAME_UPDATE', category: 'members'     },

  // ── Roles ─────────────────────────────────────────────────────────────────
  { name: '🛡️ Rol Creado',            value: 'ROLE_CREATE',            category: 'roles'       },
  { name: '🗑️ Rol Eliminado',          value: 'ROLE_DELETE',            category: 'roles'       },
  { name: '✏️ Rol Editado',            value: 'ROLE_UPDATE',            category: 'roles'       },

  // ── Canales ───────────────────────────────────────────────────────────────
  { name: '📢 Canal Creado',           value: 'CHANNEL_CREATE',         category: 'channels'    },
  { name: '📉 Canal Eliminado',        value: 'CHANNEL_DELETE',         category: 'channels'    },
  { name: '🔧 Canal Editado',          value: 'CHANNEL_UPDATE',         category: 'channels'    },

  // ── Voz ───────────────────────────────────────────────────────────────────
  { name: '🔊 Entró a Voz',            value: 'VOICE_JOIN',             category: 'voice'       },
  { name: '🔇 Salió de Voz',           value: 'VOICE_LEAVE',            category: 'voice'       },
  { name: '🔀 Movido de Canal',        value: 'VOICE_MOVE',             category: 'voice'       },

  // ── Servidor ──────────────────────────────────────────────────────────────
  { name: '🏠 Servidor Actualizado',   value: 'GUILD_UPDATE',           category: 'server'      },
  { name: '😀 Emoji Creado',           value: 'EMOJI_CREATE',           category: 'server'      },
  { name: '🗑️ Emoji Eliminado',        value: 'EMOJI_DELETE',           category: 'server'      },
  { name: '🔗 Invitación Creada',      value: 'INVITE_CREATE',          category: 'server'      },
  { name: '❌ Invitación Eliminada',   value: 'INVITE_DELETE',          category: 'server'      },

  // ── Moderación ────────────────────────────────────────────────────────────
  { name: '🤖 AutoMod Acción',         value: 'AUTOMOD_ACTION',         category: 'moderation'  }
];

/** Array plano de strings — para validación rápida */
const VALID_EVENTS = LOG_EVENTS.map(e => e.value);

/** Mapa event → metadata */
const EVENT_MAP = Object.fromEntries(LOG_EVENTS.map(e => [e.value, e]));

/** Colores por defecto por categoría */
const CATEGORY_COLORS = {
  messages:   '#ED4245',
  members:    '#57F287',
  roles:      '#FEE75C',
  channels:   '#5865F2',
  voice:      '#EB459E',
  server:     '#FF6B35',
  moderation: '#FF0000'
};

module.exports = { LOG_EVENTS, VALID_EVENTS, EVENT_MAP, CATEGORY_COLORS };