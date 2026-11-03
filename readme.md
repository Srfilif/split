# 🤖 Split Bot

Bot multifuncional ("todo en uno") de Discord desarrollado con **Node.js** y **Discord.js v14**: moderación completa, niveles, economía, giveaways, sugerencias, tickets, bienvenida/salidas, logger de servidor, AutoMod y más.

> **102 comandos slash** · 8 categorías · **30 modelos de datos** (Prisma + PostgreSQL) · CI con lint y tests

---

## ✨ Sistemas

| Sistema | Descripción |
|---|---|
| 🛡️ **Moderación** | Warns con auto-acción configurable, ban/kick/timeout/tempban (con desbaneo automático por scheduler), purge con registro, casos numerados por servidor, historial y estadísticas de moderadores |
| ⚙️ **AutoMod** | Motor real de análisis de mensajes: anti-invites (con whitelist por guild), anti-links (con whitelist de dominios), filtro de palabras con anti-evasión (leetspeak/acentos/relleno), anti-spam (ventana deslizante), anti-menciones y anti-mass-emoji. Acciones: delete/timeout/kick/ban + strikes y canal de logs |
| 🎫 **Tickets** | Panel con botones, claim, cierre con transcript en HTML y sistema de guardado |
| 🎉 **Giveaways** | Panel con botón de participación, rol requerido, scheduler de finalización automática (sobrevive reinicios), reroll y parser de duración flexible (`1d 12h`, `3d2h15m`, `2horas`...) |
| 💰 **Economía** | Balances cash/banco, daily con racha y ventana de gracia, work, transferencias atómicas, tienda con items que otorgan roles y stock limitado, transacciones auditables |
| 🏆 **Niveles/XP** | XP por mensajes con cooldown, curva Mee6-like, rank con progreso, leaderboard, recompensas por nivel (roles automáticos) y canales/roles sin XP |
| 💡 **Sugerencias** | Modal de envío, revisión de staff (aprobar/rechazar con razón), votos persistentes por usuario con contadores en vivo, numeración por servidor y estadísticas |
| 🎊 **Bienvenida/Salidas** | Mensajes y embeds configurables con 15 placeholders (`{user}`, `{memberCount}`, `{accountAge}`...), DM de bienvenida, autorole, banner/miniatura y previsualización con `/welcome test` |
| 📜 **Logger de servidor** | 25+ eventos registrados (canales, roles, mensajes, bans, membros, voz...) con configuración por canal |
| 🎌 **Anime/Roleplay/Fun** | 33 acciones de roleplay con GIFs (hug, kiss, pat, slap, bonk...), imágenes SFW de anime con doble filtro de seguridad (Nekos API) y comandos clásicos (8ball, ship, meme, rps...) |

## 📋 Comandos

### General (15)
`/ping` · `/help [comando]` · `/userinfo` · `/about` · `/uptime` · `/rank [usuario]` · `/leaderboard [página]` · `/suggest` · `/bal [usuario]` · `/baltop` · `/daily` · `/work` · `/pay` · `/bank` · `/shop`

### Moderación (29)
`/warn` · `/warnings` · `/clearwarnings` · `/removewarn` · `/ban` · `/softban` · `/tempban` · `/unban` · `/kick` · `/timeout` · `/untimeout` · `/purge` · `/lock` · `/unlock` · `/slowmode` · `/case` · `/cases` · `/history` · `/modlog` · `/modstats` · `/audit` · `/ticket` · `/giveaway` · `/suggestions` · `/automod` · `/levelconfig` · `/givexp` · `/logger` · `/economyadmin`

### Roleplay — Acciones (33)
`/hug` · `/kiss` · `/clap` · `/angry` · `/pat` · `/slap` · `/poke` · `/tickle` · `/cuddle` · `/bite` · `/punch` · `/highfive` · `/handhold` · `/yeet` · `/bonk` · `/nom` · `/shoot` · `/stare` · `/baka` · `/wave` · `/dance` · `/laugh` · `/smile` · `/blush` · `/smug` · `/pout` · `/cry` · `/shrug` · `/sleep` · `/run` · `/think` · `/thumbsup` · `/facepalm`

### Fun (15) · Anime (3) · Utils (5)
`/8ball` · `/cat` · `/dog` · `/coinflip` · `/dice` · `/iq` · `/meme` · `/neko` · `/waifu` · `/reverse` · `/roast` · `/rps` · `/ship` · `/welcome` · `/goodbye` — `/anime neko|random` · `/maid` · `/bunnygirl` — `/avatar` · `/botinfo` · `/serverinfo` · `/roles` · `/updates`

### Owner / Debug
`/sendupdate` (envía updates por DM a los dueños de todos los servidores; requiere `OWNER_IDS`) · `/test-welcome`

---

## 🚀 Instalación

### Prerrequisitos
- **Node.js 20+** (LTS)
- **PostgreSQL** (o una base gestionada: Neon, Supabase, Railway...)
- Una aplicación de bot en el [Portal de Desarrolladores de Discord](https://discord.com/developers/applications) con **Server Members Intent** y **Message Content Intent** activados

### 1. Instalar dependencias

```bash
npm install
```

### 2. Configurar variables de entorno

Crea un archivo `.env` en la raíz:

```env
# ── Discord (obligatorias) ──
DISCORD_TOKEN=tu_bot_token
CLIENT_ID=id_de_la_aplicacion
GUILD_ID=id_de_tu_servidor_de_pruebas

# ── Base de datos (obligatoria) ──
DATABASE_URL=postgresql://usuario:password@host:5432/basededatos

# ── Opcionales ──
OWNER_IDS=id1,id2            # dueños que pueden usar /sendupdate
LOG_LEVEL=info               # error | warn | info | debug | silly
LOG_TO_FILE=true             # salida a logs/ con rotación diaria
LOG_DIR=logs/                # carpeta de logs
LOG_RETENTION_DAYS=14        # 0 = conservar todo
NODE_ENV=production
```

### 3. Crear la base de datos

```bash
npx prisma migrate dev      # desarrollo: aplica migraciones
npx prisma generate         # regenera el cliente (si hace falta)
```

### 4. Desplegar comandos

```bash
npm run deploy              # global (puede tardar hasta 1 hora)
npm run deploy -- --guild   # solo al servidor de GUILD_ID (instantáneo, desarrollo)
```

### 5. Iniciar

```bash
npm start                   # producción
npm run dev                 # desarrollo (tsx watch)
```

### 6. Dashboard y landing (opcional)

El bot incluye servidor web con **landing pública** (`/`) y **dashboard** (`/dashboard`) para configurar los 9 módulos sin comandos.

```env
ENABLE_DASHBOARD=true
DASHBOARD_PORT=3000
DASHBOARD_URL=http://localhost:3000
CLIENT_SECRET=tu_client_secret       # Portal Discord → OAuth2 → Client Secret
DASHBOARD_SECRET=secreto_largo_aleatorio
```

1. En el [Portal de Discord](https://discord.com/developers/applications) → tu app → **OAuth2** → añade en **Redirects**: `http://localhost:3000/auth/callback` (o tu `DASHBOARD_URL` + `/auth/callback` en producción).
2. Arranca con `npm start` (web + bot juntos) o solo la web con `npm run dashboard`.
3. Abre `http://localhost:3000` y entra al dashboard con tu cuenta de Discord.

El login usa OAuth2 (`identify` + `guilds`) y solo muestra los servidores donde tengas **Gestionar servidor** y esté el bot.

---

## 🧪 Calidad: tests, lint y CI

```bash
npm test        # tests con node:test (nativo, sin dependencias)
npm run lint    # ESLint 9 (flat config)
npm run lint:fix
```

- Los **tests** cubren la lógica pura: parser de duraciones, motor de placeholders, curva de XP y filtros SFW de la API de anime
- **GitHub Actions** (`.github/workflows/ci.yml`): en cada push/PR ejecuta lint + tests + validación del schema de Prisma

### Convenciones de arquitectura ([guía completa](docs/architecture.md))

```
evento (events/)  →  servicio (services/)  →  repositorio (repositories/)  →  Prisma
```

- **Lógica pura en `src/utils/`** (`durationParser`, `xpCurve`, `placeholders`): funciones sin efectos, testeables en aislamiento
- Los **servicios** contienen las reglas de negocio y efectos de Discord; los **repositorios**, el acceso a datos
- Los **handlers de interacciones** (`src/handlers/*Interactions.js`) enrutan botones/menus por prefijo de `customId` desde `interactionCreate`
- Comandos de admin con `setDefaultMemberPermissions()`; validaciones de guild en servicios (evita acciones cross-guild)

## 📁 Estructura

```
split-bot/
├── .github/workflows/ci.yml    # CI: lint + tests + prisma validate
├── prisma/
│   └── schema.prisma           # 30 modelos (moderación, niveles, economía...)
├── src/
│   ├── commands/
│   │   ├── anime/              # /anime, /maid, /bunnygirl
│   │   ├── debug/              # herramientas de depuración
│   │   ├── fun/                # juegos e imágenes
│   │   ├── general/            # comandos de usuario
│   │   ├── moderation/         # moderación y config de sistemas
│   │   ├── owner/              # comandos reservados
│   │   ├── roleplay/           # acciones con GIFs
│   │   └── utils/              # utilidades informativas
│   ├── events/                 # messageCreate, clientReady, guildMemberAdd...
│   ├── handlers/               # carga de comandos/eventos + routers de interacciones
│   ├── repositories/           # acceso a datos (Prisma)
│   ├── services/               # lógica de negocio (10 servicios)
│   ├── utils/                  # logger, embeds, placeholders, parsers, APIs
│   ├── composition.ts          # raíz de composición (cablea puertos y adaptadores)
│   ├── shared/                 # kernel: entidades, VOs, puertos, adaptadores base
│   ├── modules/                # contextos DDD (moderation migrado; resto en JS)
│   ├── database/               # singleton de Prisma
│   ├── config/config.json
│   ├── client.js               # BotClient (intents, cooldowns, stats)
│   ├── index.js                # arranque y shutdown elegante
│   ├── deploy-commands.js
│   └── dashboard/              # landing + dashboard web (Express)
├── tests/                      # node:test: 129 tests en 36 suites
├── logs/                       # salida del logger (gitignored)
├── eslint.config.js
└── package.json
```

## 🔧 Desarrollo

### Crear un comando

```javascript
// src/commands/general/micomando.js
const { SlashCommandBuilder } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('micomando')
        .setDescription('Descripción de mi comando'),

    category: 'General', // se agrupa solo en /help
    cooldown: 5,         // segundos

    async execute(interaction) {
        await interaction.reply({
            embeds: [EmbedUtils.createSuccessEmbed('Listo', 'Funciona!')],
        });
    },
};
```

Luego: `npm run deploy -- --guild` para registrarlo en tu servidor de pruebas.

### Crear un evento

```javascript
// src/events/miEvento.js
const Logger = require('../utils/logger');

module.exports = {
    name: 'guildMemberAdd',   // nombre del evento de discord.js
    once: false,
    description: 'Descripción',
    async execute(...args) {
        Logger.info('Evento ejecutado');
    },
};
```

### Sistema de logging

Salida simultánea a consola (coloreada, con niveles por `LOG_LEVEL`) y a `logs/bot-YYYY-MM-DD.log` (rotación diaria + retención automática):

```javascript
const Logger = require('./utils/logger');

Logger.info('Información');        // [INFO]
Logger.success('Éxito');           // [SUCCESS]
Logger.warn('Advertencia');        // [WARN]
Logger.error(new Error('...'));    // [ERROR] con stack
Logger.debug('Detalle');           // solo con LOG_LEVEL=debug
Logger.command(user, cmd, guild);  // [COMMAND]
```

### Hot reload (desarrollo)

```javascript
await client.commandHandler.reloadCommand('ping');
await client.commandHandler.reloadAllCommands();
```

---

## ⚙️ Scripts

| Comando | Descripción |
|---|---|
| `npm start` | Iniciar el bot |
| `npm run dev` | Desarrollo con nodemon |
| `npm run deploy` | Desplegar comandos slash |
| `npm run dashboard` | Solo el servidor web (landing + dashboard) |
| `npm run typecheck` | Chequeo de tipos (tsc, sin emitir) |
| `npm run build` | Compila a dist/ (producción) |
| `npm test` | Ejecutar tests |
| `npm run lint` / `lint:fix` | ESLint |

## 📝 Notas

- Los **schedulers** (tempbans y giveaways) consultan la BD al arrancar: los temporizadores sobreviven reinicios del bot
- La numeración de casos de moderación es **transaccional**: dos mods sancionando a la vez nunca colisionan
- El motor de AutoMod corre **antes** del sistema de XP: los mensajes eliminados no otorgan XP
- Las imágenes de anime pasan un **doble filtro SFW** (rating de la API + blocklist de tags propia) porque el rating de la API no es fiable

---

Hecho con ❤️ por **SrFilif** · Support by KorxTeam
