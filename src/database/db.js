const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const Logger = require('../utils/logger');

class Database {
    constructor() {
        this.db = null;
        this.dbPath = process.env.DB_PATH || './database/bot.db';
    }

    async connect() {
        return new Promise((resolve, reject) => {
            // Crear directorio si no existe
            const dbDir = path.dirname(this.dbPath);
            if (!fs.existsSync(dbDir)) {
                fs.mkdirSync(dbDir, { recursive: true });
            }

            this.db = new sqlite3.Database(this.dbPath, (err) => {
                if (err) {
                    Logger.error(`Error conectando a la base de datos: ${err.message}`);
                    reject(err);
                } else {
                    Logger.success('Conectado a la base de datos SQLite');
                    this.initTables().then(resolve).catch(reject);
                }
            });
        });
    }

    async initTables() {
        return new Promise((resolve, reject) => {
            const createTables = `
                CREATE TABLE IF NOT EXISTS user_stats (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id TEXT UNIQUE NOT NULL,
                    username TEXT NOT NULL,
                    commands_used INTEGER DEFAULT 0,
                    last_command_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS guild_settings (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT UNIQUE NOT NULL,
                    welcome_channel TEXT,
                    modlog_channel TEXT,
                    prefix TEXT DEFAULT '!',
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS command_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id TEXT NOT NULL,
                    guild_id TEXT,
                    command_name TEXT NOT NULL,
                    executed_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS moderation_actions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    case_id INTEGER NOT NULL,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    moderator_id TEXT NOT NULL,
                    action_type TEXT NOT NULL,
                    reason TEXT,
                    duration INTEGER,
                    expires_at DATETIME,
                    active BOOLEAN DEFAULT 1,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS warnings (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    moderator_id TEXT NOT NULL,
                    reason TEXT NOT NULL,
                    active BOOLEAN DEFAULT 1,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS mutes (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    moderator_id TEXT NOT NULL,
                    reason TEXT,
                    expires_at DATETIME,
                    active BOOLEAN DEFAULT 1,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS automod_config (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT UNIQUE NOT NULL,
                    spam_protection BOOLEAN DEFAULT 0,
                    link_protection BOOLEAN DEFAULT 0,
                    bad_words_filter BOOLEAN DEFAULT 0,
                    max_mentions INTEGER DEFAULT 5,
                    max_emojis INTEGER DEFAULT 10,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
            `;

            this.db.exec(createTables, (err) => {
                if (err) {
                    Logger.error(`Error creando tablas: ${err.message}`);
                    reject(err);
                } else {
                    Logger.success('Tablas de la base de datos inicializadas correctamente');
                    resolve();
                }
            });
        });
    }

    // Métodos existentes...
    async incrementUserCommands(userId, username, commandName, guildId = null) {
        return new Promise((resolve, reject) => {
            const insertOrUpdate = `
                INSERT INTO user_stats (user_id, username, commands_used, last_command_at, updated_at)
                VALUES (?, ?, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                ON CONFLICT(user_id) DO UPDATE SET
                    username = excluded.username,
                    commands_used = commands_used + 1,
                    last_command_at = CURRENT_TIMESTAMP,
                    updated_at = CURRENT_TIMESTAMP;
            `;

            const logCommand = `
                INSERT INTO command_logs (user_id, guild_id, command_name)
                VALUES (?, ?, ?);
            `;

            this.db.run(insertOrUpdate, [userId, username], (err) => {
                if (err) {
                    Logger.error(`Error actualizando estadísticas de usuario: ${err.message}`);
                    reject(err);
                    return;
                }

                this.db.run(logCommand, [userId, guildId, commandName], (err) => {
                    if (err) {
                        Logger.error(`Error registrando comando: ${err.message}`);
                        reject(err);
                    } else {
                        resolve();
                    }
                });
            });
        });
    }

    // Nuevos métodos para moderación
    async getNextCaseId(guildId) {
        return new Promise((resolve, reject) => {
            const query = `SELECT MAX(case_id) as max_case FROM moderation_actions WHERE guild_id = ?`;
            
            this.db.get(query, [guildId], (err, row) => {
                if (err) {
                    Logger.error(`Error obteniendo siguiente case ID: ${err.message}`);
                    reject(err);
                } else {
                    const nextCase = (row.max_case || 0) + 1;
                    resolve(nextCase);
                }
            });
        });
    }

    async addModerationAction(guildId, userId, moderatorId, actionType, reason = null, duration = null) {
        return new Promise(async (resolve, reject) => {
            try {
                const caseId = await this.getNextCaseId(guildId);
                const expiresAt = duration ? new Date(Date.now() + duration * 1000).toISOString() : null;

                const query = `
                    INSERT INTO moderation_actions (case_id, guild_id, user_id, moderator_id, action_type, reason, duration, expires_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                `;

                this.db.run(query, [caseId, guildId, userId, moderatorId, actionType, reason, duration, expiresAt], function(err) {
                    if (err) {
                        Logger.error(`Error registrando acción de moderación: ${err.message}`);
                        reject(err);
                    } else {
                        resolve({ caseId, id: this.lastID });
                    }
                });
            } catch (error) {
                reject(error);
            }
        });
    }

    async addWarning(guildId, userId, moderatorId, reason) {
        return new Promise((resolve, reject) => {
            const query = `
                INSERT INTO warnings (guild_id, user_id, moderator_id, reason)
                VALUES (?, ?, ?, ?)
            `;

            this.db.run(query, [guildId, userId, moderatorId, reason], function(err) {
                if (err) {
                    Logger.error(`Error agregando advertencia: ${err.message}`);
                    reject(err);
                } else {
                    resolve(this.lastID);
                }
            });
        });
    }

    async getUserWarnings(guildId, userId, activeOnly = true) {
        return new Promise((resolve, reject) => {
            let query = `SELECT * FROM warnings WHERE guild_id = ? AND user_id = ?`;
            if (activeOnly) query += ` AND active = 1`;
            query += ` ORDER BY created_at DESC`;

            this.db.all(query, [guildId, userId], (err, rows) => {
                if (err) {
                    Logger.error(`Error obteniendo advertencias: ${err.message}`);
                    reject(err);
                } else {
                    resolve(rows || []);
                }
            });
        });
    }

    async clearWarnings(guildId, userId) {
        return new Promise((resolve, reject) => {
            const query = `UPDATE warnings SET active = 0 WHERE guild_id = ? AND user_id = ? AND active = 1`;

            this.db.run(query, [guildId, userId], function(err) {
                if (err) {
                    Logger.error(`Error limpiando advertencias: ${err.message}`);
                    reject(err);
                } else {
                    resolve(this.changes);
                }
            });
        });
    }

    async addMute(guildId, userId, moderatorId, reason = null, duration = null) {
        return new Promise((resolve, reject) => {
            const expiresAt = duration ? new Date(Date.now() + duration * 1000).toISOString() : null;
            
            const query = `
                INSERT INTO mutes (guild_id, user_id, moderator_id, reason, expires_at)
                VALUES (?, ?, ?, ?, ?)
            `;

            this.db.run(query, [guildId, userId, moderatorId, reason, expiresAt], function(err) {
                if (err) {
                    Logger.error(`Error agregando mute: ${err.message}`);
                    reject(err);
                } else {
                    resolve(this.lastID);
                }
            });
        });
    }

    async removeMute(guildId, userId) {
        return new Promise((resolve, reject) => {
            const query = `UPDATE mutes SET active = 0 WHERE guild_id = ? AND user_id = ? AND active = 1`;

            this.db.run(query, [guildId, userId], function(err) {
                if (err) {
                    Logger.error(`Error removiendo mute: ${err.message}`);
                    reject(err);
                } else {
                    resolve(this.changes > 0);
                }
            });
        });
    }

    async getActiveMutes() {
        return new Promise((resolve, reject) => {
            const query = `
                SELECT * FROM mutes 
                WHERE active = 1 AND expires_at IS NOT NULL AND expires_at <= datetime('now')
            `;

            this.db.all(query, [], (err, rows) => {
                if (err) {
                    Logger.error(`Error obteniendo mutes expirados: ${err.message}`);
                    reject(err);
                } else {
                    resolve(rows || []);
                }
            });
        });
    }

    async getModerationHistory(guildId, userId, limit = 10) {
        return new Promise((resolve, reject) => {
            const query = `
                SELECT * FROM moderation_actions 
                WHERE guild_id = ? AND user_id = ? 
                ORDER BY created_at DESC 
                LIMIT ?
            `;

            this.db.all(query, [guildId, userId, limit], (err, rows) => {
                if (err) {
                    Logger.error(`Error obteniendo historial de moderación: ${err.message}`);
                    reject(err);
                } else {
                    resolve(rows || []);
                }
            });
        });
    }

    async setModlogChannel(guildId, channelId) {
        return new Promise((resolve, reject) => {
            const insertOrUpdate = `
                INSERT INTO guild_settings (guild_id, modlog_channel, updated_at)
                VALUES (?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(guild_id) DO UPDATE SET
                    modlog_channel = excluded.modlog_channel,
                    updated_at = CURRENT_TIMESTAMP;
            `;

            this.db.run(insertOrUpdate, [guildId, channelId], function(err) {
                if (err) {
                    Logger.error(`Error configurando canal de modlog: ${err.message}`);
                    reject(err);
                } else {
                    resolve();
                }
            });
        });
    }

    // Métodos existentes...
    async getUserStats(userId) {
        return new Promise((resolve, reject) => {
            const query = `SELECT * FROM user_stats WHERE user_id = ?`;
            
            this.db.get(query, [userId], (err, row) => {
                if (err) {
                    Logger.error(`Error obteniendo estadísticas de usuario: ${err.message}`);
                    reject(err);
                } else {
                    resolve(row);
                }
            });
        });
    }

    async getGuildSettings(guildId) {
        return new Promise((resolve, reject) => {
            const query = `SELECT * FROM guild_settings WHERE guild_id = ?`;
            
            this.db.get(query, [guildId], (err, row) => {
                if (err) {
                    Logger.error(`Error obteniendo configuración del servidor: ${err.message}`);
                    reject(err);
                } else {
                    resolve(row);
                }
            });
        });
    }

    close() {
        if (this.db) {
            this.db.close((err) => {
                if (err) {
                    Logger.error(`Error cerrando la base de datos: ${err.message}`);
                } else {
                    Logger.info('Conexión a la base de datos cerrada');
                }
            });
        }
    }
}

module.exports = new Database();