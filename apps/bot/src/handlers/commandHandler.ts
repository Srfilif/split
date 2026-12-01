import { loadModule, isModuleFile } from '../utils/load-module.js';
import fs from 'fs';
import path from 'path';
import { Collection } from 'discord.js';
import Logger from '../utils/logger.js';

class CommandHandler {
    client!: any;

    constructor(client) {
        this.client = client;
        this.client.commands = new Collection();
    }

    async loadCommands() {
        const commandsPath = path.join(__dirname, '../commands');
        
        if (!fs.existsSync(commandsPath)) {
            Logger.error('La carpeta de comandos no existe');
            return;
        }

        const commandFolders = fs.readdirSync(commandsPath).filter(folder => 
            fs.statSync(path.join(commandsPath, folder)).isDirectory()
        );

        let totalCommands = 0;

        for (const folder of commandFolders) {
            const folderPath = path.join(commandsPath, folder);
            const commandFiles = fs.readdirSync(folderPath).filter(isModuleFile);

            Logger.info(`Cargando comandos de la carpeta: ${folder}`);

            for (const file of commandFiles) {
                const filePath = path.join(folderPath, file);
                
                try {
                    // Limpiar caché para hot reload en desarrollo
                    if (process.env.NODE_ENV === 'development') {
                        delete require.cache[require.resolve(filePath)];
                    }

                    const command = loadModule(filePath);
                    
                    // Validar estructura del comando
                    if (!this.validateCommand(command, file)) {
                        continue;
                    }

                    // Agregar información adicional al comando
                    command.category = folder;
                    command.filePath = filePath;

                    this.client.commands.set(command.data.name, command);
                    totalCommands++;
                    
                    Logger.debug(`Comando cargado: ${command.data.name} (${folder}/${file})`);
                    
                } catch (error) {
                    Logger.error(`Error cargando comando ${file}: ${error.message}`);
                }
            }
        }

        Logger.success(`Se cargaron ${totalCommands} comandos correctamente`);
        return totalCommands;
    }

    validateCommand(command, fileName) {
        // Verificar que tenga la estructura correcta
        if (!command.data || !command.execute) {
            Logger.error(`El comando ${fileName} no tiene la estructura correcta (falta 'data' o 'execute')`);
            return false;
        }

        // Verificar que tenga nombre
        if (!command.data.name) {
            Logger.error(`El comando ${fileName} no tiene nombre definido`);
            return false;
        }

        // Verificar que no sea duplicado
        if (this.client.commands.has(command.data.name)) {
            Logger.warn(`El comando ${command.data.name} ya existe y será sobrescrito`);
        }

        return true;
    }

    async reloadCommand(commandName) {
        const command = this.client.commands.get(commandName);
        
        if (!command) {
            throw new Error(`El comando ${commandName} no existe`);
        }

        try {
            // Limpiar caché
            delete require.cache[require.resolve(command.filePath)];
            
            // Recargar comando
            const newCommand = loadModule(command.filePath);
            
            if (!this.validateCommand(newCommand, path.basename(command.filePath))) {
                throw new Error('El comando recargado no tiene una estructura válida');
            }

            // Mantener información adicional
            newCommand.category = command.category;
            newCommand.filePath = command.filePath;
            
            this.client.commands.set(commandName, newCommand);
            
            Logger.success(`Comando ${commandName} recargado correctamente`);
            return true;
            
        } catch (error) {
            Logger.error(`Error recargando comando ${commandName}: ${error.message}`);
            throw error;
        }
    }

    async reloadAllCommands() {
        try {
            // Limpiar comandos existentes
            this.client.commands.clear();
            
            // Recargar todos los comandos
            const loadedCount = await this.loadCommands();
            
            Logger.success(`Se recargaron ${loadedCount} comandos`);
            return loadedCount;
            
        } catch (error) {
            Logger.error(`Error recargando comandos: ${error.message}`);
            throw error;
        }
    }

    getCommandInfo(commandName) {
        const command = this.client.commands.get(commandName);
        
        if (!command) {
            return null;
        }

        return {
            name: command.data.name,
            description: command.data.description,
            category: command.category,
            options: command.data.options || [],
            permissions: command.permissions || [],
            cooldown: command.cooldown || 3
        };
    }

    getCommandsByCategory(category = null) {
        if (category) {
            return this.client.commands.filter(cmd => cmd.category === category);
        }

        const categories: any = {};
        
        this.client.commands.forEach(command => {
            if (!categories[command.category]) {
                categories[command.category] = [];
            }
            categories[command.category].push({
                name: command.data.name,
                description: command.data.description
            });
        });

        return categories;
    }

    getStats() {
        const total = this.client.commands.size;
        const categories: any = {};
        
        this.client.commands.forEach(command => {
            if (!categories[command.category]) {
                categories[command.category] = 0;
            }
            categories[command.category]++;
        });

        return {
            total,
            categories
        };
    }
}

export default CommandHandler;