import { loadModule, isModuleFile } from '../utils/load-module.js';
import fs from 'fs';
import path from 'path';
import Logger from '../utils/logger.js';

class EventHandler {
    client!: any;
    loadedEvents!: any;

    constructor(client) {
        this.client = client;
        this.loadedEvents = new Map();
    }

    async loadEvents() {
        const eventsPath = path.join(__dirname, '../events');
        
        if (!fs.existsSync(eventsPath)) {
            Logger.error('La carpeta de eventos no existe');
            return;
        }

        const eventFiles = fs.readdirSync(eventsPath).filter(isModuleFile);

        let totalEvents = 0;

        for (const file of eventFiles) {
            const filePath = path.join(eventsPath, file);
            
            try {
                // Limpiar caché para hot reload en desarrollo
                if (process.env.NODE_ENV === 'development') {
                    delete require.cache[require.resolve(filePath)];
                }

                const event = loadModule(filePath);
                
                // Validar estructura del evento
                if (!this.validateEvent(event, file)) {
                    continue;
                }

                // Agregar información adicional al evento
                event.filePath = filePath;
                event.fileName = file;

                // Registrar el evento
                this.registerEvent(event);
                
                this.loadedEvents.set(event.name, event);
                totalEvents++;
                
                Logger.debug(`Evento cargado: ${event.name} (${file})`);
                
            } catch (error) {
                Logger.error(`Error cargando evento ${file}: ${error.message}`);
            }
        }

        Logger.success(`Se cargaron ${totalEvents} eventos correctamente`);
        return totalEvents;
    }

    validateEvent(event, fileName) {
        // Verificar que tenga la estructura correcta
        if (!event.name || !event.execute) {
            Logger.error(`El evento ${fileName} no tiene la estructura correcta (falta 'name' o 'execute')`);
            return false;
        }

        // Verificar que el nombre sea válido
        if (typeof event.name !== 'string') {
            Logger.error(`El evento ${fileName} no tiene un nombre válido`);
            return false;
        }

        return true;
    }

    registerEvent(event) {
        if (event.once) {
            this.client.once(event.name, (...args) => event.execute(...args));
        } else {
            this.client.on(event.name, (...args) => event.execute(...args));
        }
    }

    async reloadEvent(eventName) {
        const event = this.loadedEvents.get(eventName);
        
        if (!event) {
            throw new Error(`El evento ${eventName} no existe`);
        }

        try {
            // Remover listeners existentes para este evento
            this.client.removeAllListeners(eventName);
            
            // Limpiar caché
            delete require.cache[require.resolve(event.filePath)];
            
            // Recargar evento
            const newEvent = loadModule(event.filePath);
            
            if (!this.validateEvent(newEvent, event.fileName)) {
                throw new Error('El evento recargado no tiene una estructura válida');
            }

            // Mantener información adicional
            newEvent.filePath = event.filePath;
            newEvent.fileName = event.fileName;
            
            // Registrar el evento nuevamente
            this.registerEvent(newEvent);
            
            this.loadedEvents.set(eventName, newEvent);
            
            Logger.success(`Evento ${eventName} recargado correctamente`);
            return true;
            
        } catch (error) {
            Logger.error(`Error recargando evento ${eventName}: ${error.message}`);
            throw error;
        }
    }

    async reloadAllEvents() {
        try {
            // Limpiar eventos existentes
            this.loadedEvents.forEach((event, eventName) => {
                this.client.removeAllListeners(eventName);
            });
            this.loadedEvents.clear();
            
            // Recargar todos los eventos
            const loadedCount = await this.loadEvents();
            
            Logger.success(`Se recargaron ${loadedCount} eventos`);
            return loadedCount;
            
        } catch (error) {
            Logger.error(`Error recargando eventos: ${error.message}`);
            throw error;
        }
    }

    getEventInfo(eventName) {
        const event = this.loadedEvents.get(eventName);
        
        if (!event) {
            return null;
        }

        return {
            name: event.name,
            once: event.once || false,
            fileName: event.fileName,
            description: event.description || 'Sin descripción'
        };
    }

    getStats() {
        const total = this.loadedEvents.size;
        const onceEvents = Array.from(this.loadedEvents.values()).filter((e: any) => e.once).length;
        const regularEvents = total - onceEvents;

        return {
            total,
            once: onceEvents,
            regular: regularEvents,
            events: Array.from(this.loadedEvents.keys())
        };
    }
}

export default EventHandler;