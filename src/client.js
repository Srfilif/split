const { Client, GatewayIntentBits, Partials } = require('discord.js');
const Logger = require('./utils/logger');

class BotClient extends Client {
    constructor() {
        super({
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMessages,
                GatewayIntentBits.GuildMembers,
                GatewayIntentBits.GuildPresences,
                GatewayIntentBits.MessageContent,
                GatewayIntentBits.DirectMessages
            ],
            partials: [
                Partials.Message,
                Partials.Channel,
                Partials.Reaction,
                Partials.User,
                Partials.GuildMember
            ],
            allowedMentions: {
                parse: ['users', 'roles'],
                repliedUser: false
            }
        });

        // Cooldowns para comandos
        this.cooldowns = new Map();
        
        // Stats del bot
        this.stats = {
            commandsExecuted: 0,
            messagesProcessed: 0,
            startTime: Date.now()
        };

        this.initializeErrorHandlers();
    }

    initializeErrorHandlers() {
        // Manejo de errores de Discord.js
        this.on('error', (error) => {
            Logger.error(`Error del cliente: ${error.message}`);
        });

        this.on('warn', (warning) => {
            Logger.warn(`Advertencia del cliente: ${warning}`);
        });

        this.on('debug', (debug) => {
            if (process.env.NODE_ENV === 'development') {
                Logger.debug(`Debug del cliente: ${debug}`);
            }
        });

        // Manejo de errores no capturados
        process.on('unhandledRejection', (reason, promise) => {
            Logger.error('Unhandled Rejection:');
            Logger.error(reason);
        });

        process.on('uncaughtException', (error) => {
            Logger.error('Uncaught Exception:');
            Logger.error(error);
            process.exit(1);
        });

        // Manejo de señales del sistema
        process.on('SIGINT', () => {
            Logger.info('Recibida señal SIGINT. Cerrando bot...');
            this.shutdown();
        });

        process.on('SIGTERM', () => {
            Logger.info('Recibida señal SIGTERM. Cerrando bot...');
            this.shutdown();
        });
    }

    async start() {
        try {
            Logger.info('Iniciando bot...');
            await this.login(process.env.DISCORD_TOKEN);
        } catch (error) {
            Logger.error(`Error iniciando el bot: ${error.message}`);
            process.exit(1);
        }
    }

    async shutdown() {
        try {
            Logger.info('Cerrando bot...');
            
            // Cerrar conexión a la base de datos
            const database = require('./database/db');
            database.close();
            
            // Destruir cliente de Discord
            this.destroy();
            
            Logger.success('Bot cerrado correctamente');
            process.exit(0);
        } catch (error) {
            Logger.error(`Error cerrando el bot: ${error.message}`);
            process.exit(1);
        }
    }

    // Métodos de utilidad
    getUptime() {
        const uptime = Date.now() - this.stats.startTime;
        const days = Math.floor(uptime / (1000 * 60 * 60 * 24));
        const hours = Math.floor((uptime % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((uptime % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((uptime % (1000 * 60)) / 1000);

        return { days, hours, minutes, seconds, total: uptime };
    }

    getStats() {
        return {
            ...this.stats,
            uptime: this.getUptime(),
            guilds: this.guilds.cache.size,
            users: this.users.cache.size,
            channels: this.channels.cache.size,
            commands: this.commands ? this.commands.size : 0,
            ping: this.ws.ping
        };
    }

    incrementCommandCount() {
        this.stats.commandsExecuted++;
    }

    incrementMessageCount() {
        this.stats.messagesProcessed++;
    }

    // Cooldown management
    getCooldown(userId, commandName) {
        const userCooldowns = this.cooldowns.get(userId) || new Map();
        return userCooldowns.get(commandName);
    }

    setCooldown(userId, commandName, duration) {
        if (!this.cooldowns.has(userId)) {
            this.cooldowns.set(userId, new Map());
        }
        
        const userCooldowns = this.cooldowns.get(userId);
        const expirationTime = Date.now() + (duration * 1000);
        
        userCooldowns.set(commandName, expirationTime);
        
        setTimeout(() => {
            userCooldowns.delete(commandName);
            if (userCooldowns.size === 0) {
                this.cooldowns.delete(userId);
            }
        }, duration * 1000);
    }

    hasCooldown(userId, commandName) {
        const cooldown = this.getCooldown(userId, commandName);
        return cooldown && cooldown > Date.now();
    }

    getRemainingCooldown(userId, commandName) {
        const cooldown = this.getCooldown(userId, commandName);
        if (!cooldown || cooldown <= Date.now()) {
            return 0;
        }
        return Math.ceil((cooldown - Date.now()) / 1000);
    }
}

module.exports = BotClient;