require('dotenv').config();
const BotClient = require('./client');
const CommandHandler = require('./handlers/commandHandler');
const EventHandler = require('./handlers/eventHandler');
const database = require('./database/db');
const Logger = require('./utils/logger');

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
        const client = new BotClient();
        
        // Conectar a la base de datos
        Logger.info('Conectando a la base de datos...');
        await database.connect();
        
        // Inicializar handlers
        Logger.info('Inicializando handlers...');
        const commandHandler = new CommandHandler(client);
        const eventHandler = new EventHandler(client);
        
        // Cargar comandos y eventos
        Logger.info('Cargando comandos...');
        await commandHandler.loadCommands();
        
        Logger.info('Cargando eventos...');
        await eventHandler.loadEvents();
        
        // Guardar referencia de los handlers en el cliente
        client.commandHandler = commandHandler;
        client.eventHandler = eventHandler;
        
        // Iniciar bot
        Logger.info('Iniciando conexión a Discord...');
        await client.start();
        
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
    process.exit(0);
}

// Manejo de errores no capturados
process.on('unhandledRejection', (reason, promise) => {
    Logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
    Logger.error('Uncaught Exception:', error);
    process.exit(1);
});

// Iniciar el bot
startBot();