// Modelos y esquemas de la base de datos
// Este archivo define las estructuras de datos utilizadas en la aplicación

/**
 * Modelo de estadísticas de usuario
 * @typedef {Object} UserStats
 * @property {number} id - ID autoincremental
 * @property {string} user_id - ID del usuario de Discord
 * @property {string} username - Nombre de usuario
 * @property {number} commands_used - Cantidad de comandos utilizados
 * @property {string} last_command_at - Timestamp del último comando ejecutado
 * @property {string} created_at - Timestamp de creación del registro
 * @property {string} updated_at - Timestamp de última actualización
 */

/**
 * Modelo de configuración de servidor
 * @typedef {Object} GuildSettings
 * @property {number} id - ID autoincremental
 * @property {string} guild_id - ID del servidor de Discord
 * @property {string} welcome_channel - ID del canal de bienvenida
 * @property {string} prefix - Prefijo de comandos del servidor
 * @property {string} created_at - Timestamp de creación del registro
 * @property {string} updated_at - Timestamp de última actualización
 */

/**
 * Modelo de log de comandos
 * @typedef {Object} CommandLog
 * @property {number} id - ID autoincremental
 * @property {string} user_id - ID del usuario que ejecutó el comando
 * @property {string} guild_id - ID del servidor donde se ejecutó (null para DMs)
 * @property {string} command_name - Nombre del comando ejecutado
 * @property {string} executed_at - Timestamp de ejecución
 */

// Esquemas de validación para los datos
const UserStatsSchema = {
    user_id: { type: 'string', required: true },
    username: { type: 'string', required: true },
    commands_used: { type: 'number', default: 0 },
    last_command_at: { type: 'string', default: null },
    created_at: { type: 'string', default: null },
    updated_at: { type: 'string', default: null }
};

const GuildSettingsSchema = {
    guild_id: { type: 'string', required: true },
    welcome_channel: { type: 'string', default: null },
    prefix: { type: 'string', default: '!' },
    created_at: { type: 'string', default: null },
    updated_at: { type: 'string', default: null }
};

const CommandLogSchema = {
    user_id: { type: 'string', required: true },
    guild_id: { type: 'string', default: null },
    command_name: { type: 'string', required: true },
    executed_at: { type: 'string', default: null }
};

// Funciones de utilidad para validar datos
class ModelValidator {
    static validateUserStats(data) {
        const errors = [];
        
        if (!data.user_id || typeof data.user_id !== 'string') {
            errors.push('user_id es requerido y debe ser string');
        }
        
        if (!data.username || typeof data.username !== 'string') {
            errors.push('username es requerido y debe ser string');
        }
        
        if (data.commands_used !== undefined && typeof data.commands_used !== 'number') {
            errors.push('commands_used debe ser número');
        }
        
        return {
            isValid: errors.length === 0,
            errors
        };
    }
    
    static validateGuildSettings(data) {
        const errors = [];
        
        if (!data.guild_id || typeof data.guild_id !== 'string') {
            errors.push('guild_id es requerido y debe ser string');
        }
        
        if (data.welcome_channel !== undefined && data.welcome_channel !== null && typeof data.welcome_channel !== 'string') {
            errors.push('welcome_channel debe ser string o null');
        }
        
        if (data.prefix !== undefined && typeof data.prefix !== 'string') {
            errors.push('prefix debe ser string');
        }
        
        return {
            isValid: errors.length === 0,
            errors
        };
    }
    
    static validateCommandLog(data) {
        const errors = [];
        
        if (!data.user_id || typeof data.user_id !== 'string') {
            errors.push('user_id es requerido y debe ser string');
        }
        
        if (!data.command_name || typeof data.command_name !== 'string') {
            errors.push('command_name es requerido y debe ser string');
        }
        
        if (data.guild_id !== undefined && data.guild_id !== null && typeof data.guild_id !== 'string') {
            errors.push('guild_id debe ser string o null');
        }
        
        return {
            isValid: errors.length === 0,
            errors
        };
    }
}

module.exports = {
    UserStatsSchema,
    GuildSettingsSchema,
    CommandLogSchema,
    ModelValidator
};