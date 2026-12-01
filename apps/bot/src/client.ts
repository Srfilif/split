import database from './database/index.js';
import { Client, GatewayIntentBits, Partials } from 'discord.js';
import type { Collection } from 'discord.js';
import Logger from './utils/logger.js';

class BotClient extends Client {
    cooldowns!: Map<string, Map<string, number>>;
    commands!: Collection<string, unknown>;
    commandHandler!: any;
    eventHandler!: any;
    services!: any;
    stats!: { commandsExecuted: number; messagesProcessed: number; startTime: number };

    constructor() {
        super({
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMessages,
                GatewayIntentBits.GuildMembers,
                GatewayIntentBits.MessageContent,
                GatewayIntentBits.GuildVoiceStates,
                GatewayIntentBits.DirectMessages,
                GatewayIntentBits.GuildEmojisAndStickers,
                GatewayIntentBits.GuildInvites,
                // Starboard: necesita ver reacciones añadidas/retiradas.
                GatewayIntentBits.GuildMessageReactions,
                // GuildModeration incluye los eventos de bans (guildBanAdd/Remove).
                // GuildBans y GuildPresences se retiraron: el primero es un alias
                // deprecado de este bit y el segundo no tiene handlers que lo usen.
                GatewayIntentBits.GuildModeration,
            ],
            partials: [Partials.Message, Partials.Channel, Partials.Reaction, Partials.User, Partials.GuildMember],
            allowedMentions: {
                parse: ['users', 'roles'],
                repliedUser: false,
            },
        });

        // Cooldowns para comandos
        this.cooldowns = new Map();

        // Stats del bot
        this.stats = {
            commandsExecuted: 0,
            messagesProcessed: 0,
            startTime: Date.now(),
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

        // Nota: los handlers de proceso (unhandledRejection, uncaughtException,
        // SIGINT/SIGTERM) se registran UNA sola vez en src/index.js para evitar
        // dobles cierres compitiendo por Logger.close() y process.exit().
        // Aquí solo van los handlers propios del cliente de Discord.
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

            // Cerrar conexión a la base de datos (Prisma)

            await database.disconnect();

            // Destruir cliente de Discord
            this.destroy();

            Logger.success('Bot cerrado correctamente');
            Logger.close();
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
            ping: this.ws.ping,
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
        let userCooldowns = this.cooldowns.get(userId);
        if (!userCooldowns) {
            userCooldowns = new Map();
            this.cooldowns.set(userId, userCooldowns);
        }
        const cooldownsOfUser = userCooldowns;
        const expirationTime = Date.now() + duration * 1000;

        cooldownsOfUser.set(commandName, expirationTime);

        setTimeout(() => {
            cooldownsOfUser.delete(commandName);
            if (cooldownsOfUser.size === 0) {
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

export default BotClient;
