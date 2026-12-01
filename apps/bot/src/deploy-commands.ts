import 'dotenv/config';
import { loadModule, isModuleFile } from './utils/load-module.js';
import { REST, Routes } from 'discord.js';
import fs from 'fs';
import path from 'path';
import Logger from './utils/logger.js';

// Validar variables de entorno
if (!process.env.DISCORD_TOKEN || !process.env.CLIENT_ID) {
    Logger.error('Faltan DISCORD_TOKEN o CLIENT_ID en las variables de entorno');
    process.exit(1);
}

const commands: any[] = [];
const foldersPath = path.join(__dirname, 'commands');

// Verificar que existe la carpeta de comandos
if (!fs.existsSync(foldersPath)) {
    Logger.error('La carpeta de comandos no existe');
    process.exit(1);
}

const commandFolders = fs.readdirSync(foldersPath);

Logger.info('Recopilando comandos slash...');

// Recopilar todos los comandos
for (const folder of commandFolders) {
    const folderPath = path.join(foldersPath, folder);
    
    // Verificar que sea una carpeta
    if (!fs.statSync(folderPath).isDirectory()) continue;
    
    const commandFiles = fs.readdirSync(folderPath).filter(isModuleFile);
    
    Logger.info(`Procesando carpeta: ${folder}`);
    
    for (const file of commandFiles) {
        const filePath = path.join(folderPath, file);
        
        try {
            const command = loadModule(filePath);
            
            // Verificar que el comando tenga la estructura correcta
            if ('data' in command && 'execute' in command) {
                commands.push(command.data.toJSON());
                Logger.debug(`Comando agregado: ${command.data.name} (${folder}/${file})`);
            } else {
                Logger.warn(`El comando en ${file} no tiene la estructura correcta (falta 'data' o 'execute')`);
            }
        } catch (error) {
            Logger.error(`Error cargando comando ${file}: ${error.message}`);
        }
    }
}

if (require.main === module && commands.length === 0) {
    Logger.warn('No se encontraron comandos para desplegar');
    process.exit(0);
}

Logger.success(`Se encontraron ${commands.length} comandos para desplegar`);

// Crear instancia REST
const rest = new REST().setToken(process.env.DISCORD_TOKEN);

async function deployCommands() {
    try {
        Logger.info('Iniciando actualización de comandos slash...');

        let data;
        
        if (process.env.GUILD_ID && process.argv.includes('--guild')) {
            // Desplegar a un servidor específico (más rápido para desarrollo)
            Logger.info(`Desplegando comandos al servidor: ${process.env.GUILD_ID}`);
            
            data = await rest.put(
                Routes.applicationGuildCommands(process.env.CLIENT_ID!, process.env.GUILD_ID!),
                { body: commands }
            );
            
            Logger.success(`${data.length} comandos desplegados exitosamente al servidor`);
        } else {
            // Desplegar globalmente (puede tomar hasta 1 hora en propagarse)
            Logger.info('Desplegando comandos globalmente...');
            
            data = await rest.put(
                Routes.applicationCommands(process.env.CLIENT_ID!),
                { body: commands }
            );
            
            Logger.success(`${data.length} comandos desplegados globalmente`);
            Logger.info('Los comandos globales pueden tardar hasta 1 hora en aparecer en todos los servidores');
        }

        // Mostrar detalles de los comandos desplegados
        Logger.info('Comandos desplegados:');
        data.forEach(command => {
            Logger.info(`  • /${command.name} - ${command.description}`);
        });

    } catch (error) {
        if (error.code === 50001) {
            Logger.error('Error: El bot no tiene permisos de "applications.commands" en el servidor');
            Logger.error('Asegúrate de que el bot tenga el scope "bot" y "applications.commands" cuando lo invites');
        } else if (error.code === 10004) {
            Logger.error('Error: Aplicación inválida. Verifica tu CLIENT_ID');
        } else if (error.code === 50035) {
            Logger.error('Error: Datos de comando inválidos');
            Logger.error('Verifica que todos los comandos tengan la estructura correcta');
        } else {
            Logger.error(`Error desplegando comandos: ${error.message}`);
        }
        
        Logger.error(`Detalles del error: ${error?.stack ?? error}`);
        process.exit(1);
    }
}

// Función para eliminar todos los comandos
async function clearCommands() {
    try {
        Logger.info('Eliminando todos los comandos...');
        
        if (process.env.GUILD_ID && process.argv.includes('--guild')) {
            await rest.put(
                Routes.applicationGuildCommands(process.env.CLIENT_ID!, process.env.GUILD_ID!),
                { body: [] }
            );
            Logger.success('Comandos del servidor eliminados');
        } else {
            await rest.put(
                Routes.applicationCommands(process.env.CLIENT_ID!),
                { body: [] }
            );
            Logger.success('Comandos globales eliminados');
        }
    } catch (error) {
        Logger.error(`Error eliminando comandos: ${error.message}`);
    }
}

// Ejecutar solo cuando se invoca directamente (no al hacer require)
if (require.main === module) {
    // Manejar argumentos de línea de comandos
    if (process.argv.includes('--clear')) {
        clearCommands();
    } else {
        deployCommands();
    }
}

// Mostrar ayuda si se solicita
if (process.argv.includes('--help') || process.argv.includes('-h')) {
    Logger.info(`
Uso: node deploy-commands.js [opciones]

Opciones:
  --guild     Desplegar comandos solo al servidor especificado en GUILD_ID
  --clear     Eliminar todos los comandos existentes
  --help, -h  Mostrar esta ayuda

Ejemplos:
  node deploy-commands.js                    # Desplegar comandos globalmente
  node deploy-commands.js --guild            # Desplegar al servidor específico
  node deploy-commands.js --clear            # Eliminar todos los comandos
  node deploy-commands.js --guild --clear    # Eliminar comandos del servidor
`);
}