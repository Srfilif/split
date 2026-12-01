import type { Client } from 'discord.js';
import 'dotenv/config';
import { initErrorReporter, captureError, flushErrorReporter } from './observability/error-reporter.js';
import { startMetricsServer, stopMetricsServer } from './observability/metrics.js';

initErrorReporter();
import tempBanService from './services/TempBanService.js';
import giveawayService from './services/giveawayService.js';
import statsPublisher from './jobs/stats-publisher.js';
import redisJobs from './jobs/redis.js';
import reminderService from './services/reminderService.js';
import BotClient from './client.js';
import CommandHandler from './handlers/commandHandler.js';
import EventHandler from './handlers/eventHandler.js';

import Logger from './utils/logger.js';
import database from './database/index.js';
import _shutdown from './shutdown.js';
const { createShutdownHandler } = _shutdown;

// Referencia para el cierre ordenado (se fija en startBot).
let activeClient: Client | null = null;

// Servicios expuestos en el cliente (ej. client.services.welcome desde eventos)
import welcomeService from './services/welcomeService.js';
import levelService from './services/levelService.js';

// Validar variables de entorno requeridas
const requiredEnvVars = ['DISCORD_TOKEN', 'CLIENT_ID'];
const missingEnvVars = requiredEnvVars.filter((envVar) => !process.env[envVar]);

if (missingEnvVars.length > 0) {
    Logger.error(`Faltan las siguientes variables de entorno: ${missingEnvVars.join(', ')}`);
    Logger.error('Por favor, configura tu archivo .env correctamente');
    process.exit(1);
}

async function startBot() {
    try {
        Logger.info('Iniciando sistema de bot...');

        // Crear cliente del bot

        // 1. DB primero
        await database.connect();

        const client = new BotClient();
        activeClient = client;

        // Conectar a la base de datos
        Logger.info('Conectando a la base de datos...');

        Logger.info('Inicializando handlers...');
        const commandHandler = new CommandHandler(client);
        const eventHandler = new EventHandler(client);

        // Cargar comandos y eventos
        Logger.info('Cargando comandos...');
        await commandHandler.loadCommands();

        Logger.info('Cargando eventos...');
        await eventHandler.loadEvents();

        Logger.info('Listening for moderation interactions...');

        // Guardar referencia de los handlers en el cliente
        client.commandHandler = commandHandler;
        client.eventHandler = eventHandler;

        // Exponer servicios para acceso desde eventos (client.services.*)
        client.services = {
            welcome: welcomeService,
            levels: levelService,
        };

        // Iniciar bot
        Logger.info('Iniciando conexión a Discord...');
        await client.start();

        startMetricsServer(client);

        // La web vive en apps/api; el bot solo expone el gateway de Discord.
    } catch (error) {
        Logger.error(`Error fatal iniciando el bot: ${error.message}`);
        Logger.error(error.stack);
        process.exit(1);
    }
}

// Manejo de señales del sistema para cierre elegante
const shutdown = createShutdownHandler({
    logger: Logger,
    closeLogger: () => Logger.close(),
    steps: [
        { name: 'tempbans', run: () => tempBanService.stop() },
        { name: 'giveaways', run: () => giveawayService.stop() },
        {
            name: 'stats',
            run: () => {
                statsPublisher.stop();
            },
        },
        { name: 'jobs', run: () => redisJobs.closeJobs() },
        { name: 'reminders', run: () => reminderService.stop() },
        { name: 'metrics', run: () => stopMetricsServer() },
        { name: 'sentry', run: () => flushErrorReporter() },
        {
            name: 'discord',
            run: async () => {
                if (activeClient) await activeClient.destroy();
            },
        },
        { name: 'database', run: () => database.disconnect() },
    ],
});
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// Manejo de errores no capturados
process.on('unhandledRejection', (reason) => {
    captureError(reason, { origin: 'unhandledRejection' });
    Logger.error('Unhandled Rejection:');
    if (reason instanceof Error) {
        Logger.error(`${reason.message}\n${reason.stack ?? ''}`);
    } else {
        Logger.error(String(reason));
    }
});

process.on('uncaughtException', (error) => {
    captureError(error, { origin: 'uncaughtException' });
    Logger.error('Uncaught Exception:');
    if (error instanceof Error) {
        Logger.error(`${error.message}\n${error.stack ?? ''}`);
    } else {
        Logger.error(error);
    }
    process.exit(1);
});

// Iniciar el bot
if (require.main === module) {
    startBot();
}

export default { startBot };
