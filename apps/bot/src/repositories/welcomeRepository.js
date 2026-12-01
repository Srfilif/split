const db = require('../database');

/**
 * Repository para gestionar configuraciones de bienvenida
 * @module repositories/welcomeRepository
 */
module.exports = {
    /**
     * Obtiene la configuración de bienvenida de un servidor
     * @param {string} guildId - ID del servidor de Discord
     * @returns {Promise<import('@prisma/client').WelcomeSettings | null>}
     */
    async get(guildId) {
        if (!guildId) throw new Error('guildId es requerido');

        return db.getPrisma().welcomeSettings.findUnique({
            where: { guildId }
        });
    },

    /**
     * Activa o desactiva el sistema de bienvenida
     * @param {string} guildId - ID del servidor
     * @param {boolean} enabled - Estado deseado
     * @returns {Promise<import('@prisma/client').WelcomeSettings>}
     */
    async toggle(guildId, enabled) {
        if (!guildId) throw new Error('guildId es requerido');
        if (typeof enabled !== 'boolean') throw new Error('enabled debe ser booleano');

        return db.getPrisma().welcomeSettings.upsert({
            where: { guildId },
            update: { enabled },
            create: { guildId, enabled }
        });
    },

    /**
     * Configura el canal de bienvenida
     * @param {string} guildId - ID del servidor
     * @param {string} channelId - ID del canal de texto
     * @returns {Promise<import('@prisma/client').WelcomeSettings>}
     */
    async setChannel(guildId, channelId) {
        if (!guildId || !channelId) throw new Error('guildId y channelId son requeridos');

        return db.getPrisma().welcomeSettings.upsert({
            where: { guildId },
            update: { channelId },
            create: { guildId, channelId }
        });
    },

    /**
     * Establece el mensaje de bienvenida (soporta placeholders)
     * @param {string} guildId - ID del servidor
     * @param {string} message - Mensaje personalizado
     * @returns {Promise<import('@prisma/client').WelcomeSettings>}
     */
    async setMessage(guildId, message) {
        if (!guildId) throw new Error('guildId es requerido');
        if (message && message.length > 2000) throw new Error('El mensaje no puede superar 2000 caracteres');

        return db.getPrisma().welcomeSettings.upsert({
            where: { guildId },
            update: { message },
            create: { guildId, message }
        });
    },

    /**
     * Configura si los mensajes de bienvenida usan embeds
     * @param {string} guildId - ID del servidor
     * @param {boolean} embedEnabled - Habilitar embeds
     * @returns {Promise<import('@prisma/client').WelcomeSettings>}
     */
    async setEmbedEnabled(guildId, embedEnabled) {
        if (!guildId) throw new Error('guildId es requerido');
        if (typeof embedEnabled !== 'boolean') throw new Error('embedEnabled debe ser booleano');

        return db.getPrisma().welcomeSettings.upsert({
            where: { guildId },
            update: { embedEnabled },
            create: { guildId, embedEnabled }
        });
    },

    /**
     * Establece el color del embed de bienvenida
     * @param {string} guildId - ID del servidor
     * @param {string} color - Color en formato hexadecimal (#RRGGBB)
     * @returns {Promise<import('@prisma/client').WelcomeSettings>}
     */
    async setEmbedColor(guildId, color) {
        if (!guildId) throw new Error('guildId es requerido');
        if (color && !/^#([0-9A-F]{3}){1,2}$/i.test(color)) {
            throw new Error('Color debe estar en formato hexadecimal (#RRGGBB)');
        }

        return db.getPrisma().welcomeSettings.upsert({
            where: { guildId },
            update: { embedColor: color ?? '#5865F2' },
            create: { guildId, embedColor: color ?? '#5865F2' }
        });
    },

    /**
     * Actualización genérica de cualquier campo de bienvenida.
     * @param {string} guildId
     * @param {object} data - campos válidos del modelo WelcomeSettings
     */
    async updateWelcome(guildId, data) {
        if (!guildId) throw new Error('guildId es requerido');
        return db.getPrisma().welcomeSettings.upsert({
            where: { guildId },
            update: data,
            create: { guildId, ...data }
        });
    },

    // ─────────────────────────────────────────
    // LEAVE
    // ─────────────────────────────────────────

    /**
     * Obtiene la configuración de salidas de un servidor
     */
    async getLeave(guildId) {
        if (!guildId) throw new Error('guildId es requerido');
        return db.getPrisma().leaveSettings.findUnique({ where: { guildId } });
    },

    /**
     * Activa o desactiva el sistema de salidas
     */
    async toggleLeave(guildId, enabled) {
        if (!guildId) throw new Error('guildId es requerido');
        if (typeof enabled !== 'boolean') throw new Error('enabled debe ser booleano');

        return db.getPrisma().leaveSettings.upsert({
            where: { guildId },
            update: { enabled },
            create: { guildId, enabled }
        });
    },

    /**
     * Configura el canal de salidas
     */
    async setLeaveChannel(guildId, channelId) {
        if (!guildId || !channelId) throw new Error('guildId y channelId son requeridos');

        return db.getPrisma().leaveSettings.upsert({
            where: { guildId },
            update: { channelId },
            create: { guildId, channelId }
        });
    },

    /**
     * Establece el mensaje de salida (soporta placeholders)
     */
    async setLeaveMessage(guildId, message) {
        if (!guildId) throw new Error('guildId es requerido');
        if (message && message.length > 2000) throw new Error('El mensaje no puede superar 2000 caracteres');

        return db.getPrisma().leaveSettings.upsert({
            where: { guildId },
            update: { message },
            create: { guildId, message }
        });
    },

    /**
     * Configura si los mensajes de salida usan embeds
     */
    async setLeaveEmbedEnabled(guildId, embedEnabled) {
        if (!guildId) throw new Error('guildId es requerido');
        if (typeof embedEnabled !== 'boolean') throw new Error('embedEnabled debe ser booleano');

        return db.getPrisma().leaveSettings.upsert({
            where: { guildId },
            update: { embedEnabled },
            create: { guildId, embedEnabled }
        });
    },

    /**
     * Establece el color del embed de salidas
     */
    async setLeaveEmbedColor(guildId, color) {
        if (!guildId) throw new Error('guildId es requerido');
        if (color && !/^#([0-9A-F]{3}){1,2}$/i.test(color)) {
            throw new Error('Color debe estar en formato hexadecimal (#RRGGBB)');
        }

        return db.getPrisma().leaveSettings.upsert({
            where: { guildId },
            update: { embedColor: color ?? '#ED4245' },
            create: { guildId, embedColor: color ?? '#ED4245' }
        });
    },

    /**
     * Actualización genérica de cualquier campo de salidas.
     * @param {string} guildId
     * @param {object} data - campos válidos del modelo LeaveSettings
     */
    async updateLeave(guildId, data) {
        if (!guildId) throw new Error('guildId es requerido');
        return db.getPrisma().leaveSettings.upsert({
            where: { guildId },
            update: data,
            create: { guildId, ...data }
        });
    },

    /**
     * Elimina la configuración de bienvenida de un servidor
     */
    async reset(guildId) {
        if (!guildId) throw new Error('guildId es requerido');
        return db.getPrisma().welcomeSettings.delete({ where: { guildId } }).catch(() => null);
    },

    /**
     * Elimina la configuración de salidas de un servidor
     */
    async resetLeave(guildId) {
        if (!guildId) throw new Error('guildId es requerido');
        return db.getPrisma().leaveSettings.delete({ where: { guildId } }).catch(() => null);
    }
};