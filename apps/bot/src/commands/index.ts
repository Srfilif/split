import { loadModule, isModuleFile } from '../utils/load-module.js';
// Archivo de índice para comandos
// Este archivo puede ser utilizado para exportar todos los comandos de manera centralizada

import fs from 'fs';
import path from 'path';

interface LoadedCommand {
    data: { name: string; description?: string };
    execute: unknown;
    category: string;
    filePath: string;
}

// Función para obtener todos los comandos disponibles
function getAllCommands() {
    const commands = new Map<string, LoadedCommand>();
    const commandsPath = __dirname;

    // Leer todas las carpetas en el directorio de comandos
    const commandFolders = fs
        .readdirSync(commandsPath)
        .filter((folder) => fs.statSync(path.join(commandsPath, folder)).isDirectory());

    for (const folder of commandFolders) {
        const folderPath = path.join(commandsPath, folder);
        const commandFiles = fs.readdirSync(folderPath).filter(isModuleFile);

        for (const file of commandFiles) {
            const filePath = path.join(folderPath, file);
            const command = loadModule(filePath);

            if (command.data && command.execute) {
                commands.set(command.data.name, {
                    ...command,
                    category: folder,
                    filePath,
                });
            }
        }
    }

    return commands;
}

// Función para obtener comandos por categoría
function getCommandsByCategory() {
    const allCommands = getAllCommands();
    const categories: Record<string, Array<{ name: string; description?: string; command: LoadedCommand }>> = {};

    allCommands.forEach((command) => {
        if (!categories[command.category]) {
            categories[command.category] = [];
        }
        categories[command.category].push({
            name: command.data.name,
            description: command.data.description,
            command,
        });
    });

    return categories;
}

// Función para obtener información de un comando específico
function getCommandInfo(commandName) {
    const allCommands = getAllCommands();
    return allCommands.get(commandName) || null;
}

// Función para validar la estructura de un comando
function validateCommandStructure(command, fileName) {
    const errors: string[] = [];

    if (!command.data) {
        errors.push('Falta la propiedad "data"');
    } else {
        if (!command.data.name) {
            errors.push('Falta el nombre del comando en "data.name"');
        }
        if (!command.data.description) {
            errors.push('Falta la descripción del comando en "data.description"');
        }
    }

    if (!command.execute || typeof command.execute !== 'function') {
        errors.push('Falta la función "execute" o no es una función');
    }

    if (command.cooldown && (typeof command.cooldown !== 'number' || command.cooldown < 0)) {
        errors.push('El cooldown debe ser un número positivo');
    }

    return {
        isValid: errors.length === 0,
        errors,
        fileName,
    };
}

// Función para obtener estadísticas de comandos
function getCommandStats() {
    const allCommands = getAllCommands();
    const categories = getCommandsByCategory();

    return {
        total: allCommands.size,
        categories: Object.keys(categories).length,
        byCategory: Object.keys(categories).reduce((acc, category) => {
            acc[category] = categories[category].length;
            return acc;
        }, {}),
        commands: Array.from(allCommands.keys()),
    };
}

export default {
    getAllCommands,
    getCommandsByCategory,
    getCommandInfo,
    validateCommandStructure,
    getCommandStats,
};
