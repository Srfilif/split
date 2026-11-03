/**
 * loggerRepository.js
 * Capa de acceso a datos para el sistema de logging.
 * Todas las operaciones son atómicas y validadas.
 */

'use strict';

const db      = require('../database');
const { VALID_EVENTS } = require('../constants/logEvents');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getPrisma() {
  const prisma = db.getPrisma?.();
  if (!prisma) throw new Error('Prisma client no inicializado');
  if (!prisma.guildLoggerSettings || !prisma.loggerConfig) {
    throw new Error(
      'Modelos de Logger no encontrados. Ejecuta: npx prisma generate'
    );
  }
  return prisma;
}

function assertEvent(event) {
  if (!VALID_EVENTS.includes(event))
    throw new Error(`Evento inválido: "${event}"`);
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

module.exports = {

  // ── Settings ──────────────────────────────────────────────────────────────

  /**
   * Obtiene la configuración global de un guild.
   * @returns {Promise<GuildLoggerSettings|null>}
   */
  async getSettings(guildId) {
    if (!guildId) throw new Error('guildId requerido');
    return getPrisma().guildLoggerSettings.findUnique({
      where: { guildId },
      include: { configs: true }
    });
  },

  /**
   * Activa o desactiva el sistema globalmente.
   * Si no existe la fila, la crea.
   */
  async toggleGlobal(guildId, enabled) {
    if (typeof enabled !== 'boolean') throw new Error('enabled debe ser booleano');
    return getPrisma().guildLoggerSettings.upsert({
      where:  { guildId },
      update: { enabled },
      create: { guildId, enabled }
    });
  },

  /**
   * Actualiza opciones globales (ignoreBots, ignoredChannels, ignoredRoles).
   */
  async updateGlobalOptions(guildId, options = {}) {
    const { ignoreBots, ignoredChannels, ignoredRoles } = options;
    const data = {};

    if (typeof ignoreBots === 'boolean')   data.ignoreBots = ignoreBots;
    if (Array.isArray(ignoredChannels))    data.ignoredChannels = ignoredChannels;
    if (Array.isArray(ignoredRoles))       data.ignoredRoles    = ignoredRoles;

    return getPrisma().guildLoggerSettings.upsert({
      where:  { guildId },
      update: data,
      create: { guildId, ...data }
    });
  },

  /**
   * Asegura que exista una fila de settings para el guild (sin modificarla).
   * @returns {Promise<GuildLoggerSettings>}
   */
  async ensureSettings(guildId) {
    return getPrisma().guildLoggerSettings.upsert({
      where:  { guildId },
      update: {},
      create: { guildId }
    });
  },

  // ── Config por evento ─────────────────────────────────────────────────────

  /**
   * Obtiene la config de un evento específico.
   */
  async getConfig(guildId, event) {
    assertEvent(event);
    return getPrisma().loggerConfig.findUnique({
      where: { guildId_event: { guildId, event } }
    });
  },

  /**
   * Crea o actualiza la config de un evento.
   * Garantiza la existencia del settings padre.
   */
  async upsertConfig(guildId, event, data) {
    assertEvent(event);
    if (!data || typeof data !== 'object') throw new Error('data requerido');

    const prisma   = getPrisma();
    const settings = await this.ensureSettings(guildId);

    return prisma.loggerConfig.upsert({
      where:  { guildId_event: { guildId, event } },
      update: { ...data, updatedAt: new Date() },
      create: {
        guildId,
        event,
        settingsId: settings.id,
        ...data
      }
    });
  },

  /**
   * Activa o desactiva un evento específico sin borrar su config.
   */
  async toggleEvent(guildId, event, enabled) {
    assertEvent(event);
    if (typeof enabled !== 'boolean') throw new Error('enabled debe ser booleano');

    const existing = await getPrisma().loggerConfig.findUnique({
      where: { guildId_event: { guildId, event } }
    });

    if (!existing) throw new Error(`El evento ${event} no está configurado`);

    return getPrisma().loggerConfig.update({
      where: { guildId_event: { guildId, event } },
      data:  { enabled, updatedAt: new Date() }
    });
  },

  /**
   * Elimina la config de un evento.
   */
  async deleteConfig(guildId, event) {
    assertEvent(event);
    return getPrisma().loggerConfig.deleteMany({
      where: { guildId, event }
    });
  },

  /**
   * Devuelve todas las configs del guild ordenadas por evento.
   */
  async getAllConfigs(guildId) {
    return getPrisma().loggerConfig.findMany({
      where:   { guildId },
      orderBy: { event: 'asc' }
    });
  },

  /**
   * Elimina TODAS las configs de un guild (reset completo).
   */
  async resetAllConfigs(guildId) {
    const prisma = getPrisma();
    return prisma.$transaction([
      prisma.loggerConfig.deleteMany({ where: { guildId } }),
      prisma.guildLoggerSettings.deleteMany({ where: { guildId } })
    ]);
  }
};