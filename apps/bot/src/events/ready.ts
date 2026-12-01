import { version as discordJsVersionString } from 'discord.js';
import { ActivityType } from 'discord.js';
import Logger from '../utils/logger.js';
import TempBanService from '../services/TempBanService.js';
import GiveawayService from '../services/giveawayService.js';
import StatsPublisher from '../jobs/stats-publisher.js';
import reminderService from '../services/reminderService.js';
import automodService from '../services/automodService.js';
import inviteService from '../services/inviteService.js';
import levelService from '../services/levelService.js';
import ticketPanelService from '../services/ticketPanelService.js';
import formService from '../services/formService.js';
import verificationService from '../services/verificationService.js';
import autoRolesService from '../services/autoRolesService.js';
import roleMenuService from '../services/roleMenuService.js';
import dataRetentionService from '../services/dataRetentionService.js';

export default {
    // discord.js v15 renombra 'ready' → 'clientReady' para distinguirlo
    // del evento READY del gateway
    name: 'clientReady',
    once: true,
    description: 'Evento que se ejecuta cuando el bot está listo',

    async execute(client) {
        try {
            Logger.success(`Bot conectado como ${client.user.tag}!`);

            levelService.startVoiceXp(client);
            ticketPanelService.start(client);
            formService.start(client);
            verificationService.start(client);
            autoRolesService.start(client);
            roleMenuService.start(client);
            dataRetentionService.start(client);

            // Estado inicial de las invitaciones para detectar quién invita a cada miembro.
            await Promise.all(client.guilds.cache.map((guild) => inviteService.prime(guild)));
            Logger.info(`Conectado a ${client.guilds.cache.size} servidor(es)`);
            Logger.info(`Sirviendo a ${client.users.cache.size} usuario(s)`);

            // Configurar actividad del bot
            const activities = [
                { name: 'a los usuarios', type: ActivityType.Watching },
                { name: 'Creado con ❤️ por SrFilif', type: ActivityType.Custom },
                { name: 'comandos', type: ActivityType.Listening },
                { name: 'con Discord.js', type: ActivityType.Playing },
                { name: `en ${client.guilds.cache.size} servidores`, type: ActivityType.Competing },
            ];

            let currentActivity = 0;
            const setActivity = () => {
                client.user.setActivity(activities[currentActivity]);
                currentActivity = (currentActivity + 1) % activities.length;
            };

            // Establecer actividad inicial
            setActivity();

            // Cambiar actividad cada 30 segundos
            setInterval(setActivity, 30000);

            // Mostrar información del bot
            Logger.info('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            Logger.info(`🤖 Bot: ${client.user.tag}`);
            Logger.info(`🆔 ID: ${client.user.id}`);
            Logger.info(`🌐 Servidores: ${client.guilds.cache.size}`);
            Logger.info(`👥 Usuarios: ${client.users.cache.size}`);
            Logger.info(`📡 Ping: ${client.ws.ping}ms`);
            Logger.info(`💾 Comandos: ${client.commands ? client.commands.size : 0}`);
            Logger.info(`⚡ Node.js: ${process.version}`);
            Logger.info(`📦 Discord.js: v${discordJsVersionString}`);
            Logger.info('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

            // Nota: stats.startTime se fija una sola vez en el constructor del
            // client (única fuente de verdad para el uptime).

            // Iniciar scheduler de tempbans (desbaneo automático)
            TempBanService.start(client);

            // Iniciar scheduler de giveaways (finalización automática)
            GiveawayService.startScheduler(client);

            // Publicar stats y catálogo para la API (cada 30s)
            StatsPublisher.start(client);
            reminderService.start(client);

            // Inicializar AutoMod con el cliente (para fetchInvite en whitelist)
            automodService.init(client);

            Logger.success('¡Bot listo para usar!');
        } catch (error) {
            Logger.error(`Error en el evento ready: ${error.message}`);
        }
    },
};
