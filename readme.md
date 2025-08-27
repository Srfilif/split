# 🤖 Discord Bot Base - Node.js + Discord.js v14

Un bot de Discord completo y modular desarrollado con Node.js y Discord.js v14, que incluye manejo de comandos slash, eventos, base de datos SQLite y sistema de estadísticas.

## ✨ Características

- 🔧 **Arquitectura modular** con handlers separados para comandos y eventos
- ⚡ **Discord.js v14** con soporte completo para comandos slash
- 🗄️ **Base de datos SQLite** para estadísticas y configuraciones
- 📊 **Sistema de estadísticas** de uso de comandos por usuario
- 🎉 **Eventos automáticos** como mensajes de bienvenida
- ⏱️ **Sistema de cooldowns** para prevenir spam
- 🎨 **Embeds personalizados** y sistema de logging con colores
- 🔄 **Hot reload** de comandos y eventos en desarrollo
- 🛡️ **Manejo robusto de errores** y logging detallado

## 📋 Comandos Incluidos

### General
- `/ping` - Muestra la latencia del bot y de la API de Discord
- `/help [comando]` - Lista todos los comandos o información específica de uno
- `/userinfo [usuario]` - Información detallada del usuario con estadísticas

## 🚀 Instalación y Configuración

### Prerrequisitos
- Node.js 16.11.0 o superior
- npm o yarn
- Una aplicación de Discord Bot

### 1. Clonar y configurar el proyecto

```bash
# Clonar el repositorio o crear la estructura de carpetas
mkdir discord-bot && cd discord-bot

# Instalar dependencias
npm install
```

### 2. Configurar variables de entorno

Crea un archivo `.env` en la raíz del proyecto:

```env
# Discord Bot Configuration
DISCORD_TOKEN=tu_bot_token_aqui
CLIENT_ID=tu_client_id_aqui
GUILD_ID=tu_guild_id_aqui_para_desarrollo

# Database
DB_PATH=./database/bot.db

# Bot Configuration
PREFIX=!
NODE_ENV=development
```

### 3. Configurar el bot

Edita `src/config/config.json` según tus necesidades:

```json
{
  "welcomeChannelName": "general",
  "defaultColor": "#0099ff",
  "embedFooter": "Tu Bot • Desarrollado con ❤️",
  "ownerIds": ["tu_user_id_aqui"]
}
```

### 4. Desplegar comandos slash

```bash
# Para desarrollo (servidor específico - más rápido)
npm run deploy -- --guild

# Para producción (global - puede tomar hasta 1 hora)
npm run deploy
```

### 5. Iniciar el bot

```bash
# Producción
npm start

# Desarrollo (con nodemon)
npm run dev
```

## 📁 Estructura del Proyecto

```
discord-bot/
├── src/
│   ├── commands/
│   │   └── general/
│   │       ├── ping.js
│   │       ├── help.js
│   │       └── userinfo.js
│   ├── events/
│   │   ├── ready.js
│   │   ├── interactionCreate.js
│   │   └── guildMemberAdd.js
│   ├── handlers/
│   │   ├── commandHandler.js
│   │   └── eventHandler.js
│   ├── database/
│   │   ├── db.js
│   │   └── models.js
│   ├── utils/
│   │   ├── logger.js
│   │   └── embeds.js
│   ├── config/
│   │   └── config.json
│   ├── client.js
│   ├── index.js
│   └── deploy-commands.js
├── .env
├── package.json
└── README.md
```

## 🔧 Creación de Comandos

### Estructura básica de un comando

```javascript
const { SlashCommandBuilder } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('micomando')
        .setDescription('Descripción de mi comando')
        .addStringOption(option =>
            option.setName('parametro')
                .setDescription('Descripción del parámetro')
                .setRequired(false)
        ),
    
    cooldown: 5, // Cooldown en segundos
    permissions: ['SendMessages'], // Permisos opcionales
    
    async execute(interaction) {
        // Lógica del comando
        const embed = EmbedUtils.createSuccessEmbed(
            'Comando ejecutado',
            'El comando se ejecutó correctamente'
        );
        
        await interaction.reply({ embeds: [embed] });
    }
};
```

### Agregar un nuevo comando

1. Crea un archivo `.js` en la carpeta apropiada dentro de `src/commands/`
2. Implementa la estructura mostrada arriba
3. El comando se cargará automáticamente al reiniciar el bot
4. Ejecuta `npm run deploy` para registrar el comando en Discord

## 📚 Creación de Eventos

### Estructura básica de un evento

```javascript
const Logger = require('../utils/logger');

module.exports = {
    name: 'nombreDelEvento',
    once: false, // true si solo debe ejecutarse una vez
    description: 'Descripción del evento',
    
    async execute(...args) {
        // Lógica del evento
        Logger.info('Evento ejecutado');
    }
};
```

## 🗄️ Base de Datos

El bot utiliza SQLite con las siguientes tablas:

- **user_stats**: Estadísticas de uso de comandos por usuario
- **guild_settings**: Configuraciones específicas por servidor
- **command_logs**: Registro de comandos ejecutados

### Acceso a la base de datos

```javascript
const database = require('./database/db');

// Obtener estadísticas de usuario
const stats = await database.getUserStats(userId);

// Incrementar contador de comandos
await database.incrementUserCommands(userId, username, commandName, guildId);
```

## 🎨 Sistema de Embeds

Utiliza `EmbedUtils` para crear embeds consistentes:

```javascript
const EmbedUtils = require('../utils/embeds');

// Diferentes tipos de embeds
const successEmbed = EmbedUtils.createSuccessEmbed('Título', 'Descripción');
const errorEmbed = EmbedUtils.createErrorEmbed('Error', 'Mensaje de error');
const infoEmbed = EmbedUtils.createInfoEmbed('Info', 'Información');
const warningEmbed = EmbedUtils.createWarningEmbed('Advertencia', 'Mensaje');
```

## 📝 Sistema de Logging

El bot incluye un sistema de logging con colores:

```javascript
const Logger = require('./utils/logger');

Logger.info('Mensaje de información');
Logger.success('Mensaje de éxito');
Logger.warn('Mensaje de advertencia');
Logger.error('Mensaje de error');
Logger.debug('Mensaje de debug (solo en desarrollo)');
Logger.command(user, command, guild); // Log específico para comandos
```

## 🔄 Hot Reload

En modo desarrollo, puedes recargar comandos y eventos sin reiniciar el bot:

```javascript
// Recargar un comando específico
await client.commandHandler.reloadCommand('ping');

// Recargar todos los comandos
await client.commandHandler.reloadAllCommands();

// Recargar eventos
await client.eventHandler.reloadAllEvents();
```

## ⚙️ Scripts Disponibles

```bash
npm start          # Iniciar el bot en producción
npm run dev        # Iniciar con nodemon para desarrollo
npm run deploy     # Desplegar comandos globalmente
npm run deploy -- --guild  # Desplegar comandos al servidor específico
```

## 🛠️ Personalización

### Cambiar configuraciones básicas
Edita `src/config/config.json` para cambiar colores, mensajes y configuraciones básicas.

### Añadir nuevas categorías de comandos
Crea una nueva carpeta en `src/commands/` y añade tus comandos. Se cargarán automáticamente.

### Modificar el comportamiento de bienvenida
Edita `src/events/guildMemberAdd.js` para personalizar los mensajes de bienvenida.

### Extender la base de datos
Modifica `src/database/db.js` y `src# split
