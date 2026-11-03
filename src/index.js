require('dotenv').config();
const BotClient = require('./client');
const CommandHandler = require('./handlers/commandHandler');
const EventHandler = require('./handlers/eventHandler');

const Logger = require('./utils/logger');
const database = require('./database');

// Servicios expuestos en el cliente (ej. client.services.welcome desde eventos)
const welcomeService = require('./services/welcomeService');
const levelService = require('./services/levelService');

// Validar variables de entorno requeridas
const requiredEnvVars = ['DISCORD_TOKEN', 'CLIENT_ID'];
const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);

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

        // Dashboard web + landing (opcional)
        if (process.env.ENABLE_DASHBOARD === 'true') {
            const { startDashboard } = require('./dashboard/server');
            await startDashboard(client);
        } else {
            Logger.info('Dashboard desactivado (ENABLE_DASHBOARD != true)');
        }
        
    } catch (error) {
        Logger.error(`Error fatal iniciando el bot: ${error.message}`);
        Logger.error(error.stack);
        process.exit(1);
    }
}

// Manejo de señales del sistema para cierre elegante
process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);

function gracefulShutdown() {
    Logger.info('Recibida señal de cierre. Cerrando bot de manera elegante...');
    Logger.close();
    process.exit(0);
}

// Manejo de errores no capturados
process.on('unhandledRejection', (reason) => {
    Logger.error('Unhandled Rejection:');
    if (reason instanceof Error) {
        Logger.error(`${reason.message}\n${reason.stack ?? ''}`);
    } else {
        Logger.error(reason);
    }
});

process.on('uncaughtException', (error) => {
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

module.exports = { startBot };