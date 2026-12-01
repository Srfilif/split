<p align="center"><img src="docs/brand/readme-banner.png" alt="Split" width="100%"></p>

# Split

[![CI bot](https://github.com/srfilif/split/actions/workflows/ci-bot.yml/badge.svg)](https://github.com/srfilif/split/actions)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6)
![License](https://img.shields.io/badge/license-MIT-green)

Plataforma completa para Discord: **bot** (discord.js v14, ~100 comandos), **API** (NestJS + OAuth2),
**dashboard** (React + Vite) y **landing** (Next.js). Todo en TypeScript, en un monorepo pnpm + Turborepo.

## Arquitectura

DDD + Clean Architecture. La lógica de negocio vive en `packages/core`, dividida en contextos
(moderación, economía, niveles, tickets, sorteos, sugerencias, logger, bienvenidas, automod,
reaction roles, comandos personalizados, encuestas, recordatorios, starboard, voz temporal, antiraid,
trivia y utilidades con APIs públicas).
Cada contexto separa `domain` (puro) → `application` (casos de uso sobre puertos) → `infrastructure`
(Prisma, Redis, BullMQ). La dependencia apunta siempre hacia el dominio y **ESLint lo impone**.
Bot, API y dashboard son adaptadores delgados.

```mermaid
flowchart LR
  Discord --> Bot
  Browser --> Dashboard --> API
  Bot --> Core
  API --> Core
  subgraph Core[packages/core]
    direction TB
    Infra[infrastructure] --> App[application] --> Domain[domain]
  end
  Core --> PG[(PostgreSQL)]
  Core --> Redis[(Redis)]
```

Decisiones en [docs/adr](docs/adr). Guía de contribución en [CONTRIBUTING.md](CONTRIBUTING.md).

## Puesta en marcha

Requiere **Node.js 20+** y **pnpm 10+**.

```bash
pnpm install          # instala todo el workspace
pnpm db:generate      # genera el cliente Prisma (necesita DATABASE_URL)
pnpm typecheck        # tipos en todas las apps
pnpm lint             # lint en todas las apps
pnpm test             # tests en todas las apps
pnpm build            # build en todas las apps
pnpm dev              # todos los servicios (bot, api, dashboard, landing)
pnpm dev:bot          # bot en desarrollo
pnpm dev:api          # API (NestJS)
pnpm dev:dashboard    # dashboard (Vite)
pnpm dev:landing      # landing (Next.js, puerto 5117)
```

Usa los comandos de la raíz (Turbo ordena los builds entre paquetes).
`pnpm --filter <paquete> <comando>` suelto exige haber construido antes
sus dependencias (`@split/core`, `@split/contracts`...).

`db:generate`/`db:validate` leen `DATABASE_URL` del entorno o de un `.env`
junto al paquete (`packages/core/.env`, `apps/bot/.env`, `apps/api/.env`;
hay `.env.example` en cada sitio). Solo generan código, no conectan a la BD.

## Funciones del bot

| Área | Comandos | Notas |
| --- | --- | --- |
| Moderación | `/ban` `/kick` `/timeout` `/warn` `/tempban` `/purge` `/lock` `/case` `/modlog` … | casos numerados, historial, auditoría |
| Automod y seguridad | `/automod`, `/antiraid` | antiraid: ventana deslizante de entradas, avisa/silencia/expulsa |
| Comunidad | `/poll`, `/starboard`, `/tempvoice`, `/reactionrole`, `/customcommand`, `/remind` | encuestas con botones, ⭐ destacadas, salas de voz temporales, roles por botón, `!comandos` propios, recordatorios por DM |
| Progreso | `/rank`, `/leaderboard`, `/levelconfig` | niveles con recompensas de rol acumulativas |
| Economía | `/daily` `/work` `/pay` `/bank` `/shop` `/baltop` | tienda con roles, transacciones auditables |
| Soporte | `/ticket`, `/suggest`, `/giveaway` | transcripciones, sugerencias con votación, sorteos |
| Utilidades | `/clima` `/divisa` `/cripto` `/definir` `/wiki` | Open-Meteo, open.er-api.com, CoinGecko, dictionaryapi.dev, Wikipedia (sin clave) |
| Diversión | `/trivia`, `/8ball`, `/meme`, roleplay, anime… | trivia con Open Trivia DB |

Los comandos nuevos responden en **español o inglés** según el idioma del servidor (`packages/core/src/i18n`).

## Operación

- **Sharding:** `pnpm --filter @split/bot start:sharded` (`SHARD_COUNT` opcional; por defecto lo recomienda Discord).
- **Métricas:** define `METRICS_PORT` y expón `/metrics` (Prometheus) por shard (`METRICS_PORT + id`).
- **Errores:** define `SENTRY_DSN` para reportarlos a Sentry (no-op si no está definido).
- **Base de datos:** `pnpm db:migrate` aplica las migraciones; si tu base se creó con `db push`, marca la de
  sincronización con `prisma migrate resolve --applied 20261201020000_sync_schema` antes de desplegar.
- **Intents:** el bot usa `GuildMessageReactions` (starboard) y `GuildMembers`/`MessageContent` (privilegiados:
  actívalos en el portal de desarrolladores).

## Estructura

```text
apps/
  bot/                # bot discord.js (ver apps/bot/readme.md)
  api/                # API backend NestJS (ver apps/api/README.md)
  dashboard/          # dashboard en React + Vite (ver apps/dashboard/README.md)
  landing/            # landing en Next.js estático (ver apps/landing/README.md)
packages/
  core/               # núcleo DDD + schema Prisma (kernel, moderación)
  contracts/          # DTOs y esquemas Zod compartidos
  config/             # validación de env por app
  tsconfig/           # base TypeScript compartida (strict + nodenext)
  eslint-config/      # config ESLint compartida
```

La arquitectura del bot se documenta en [apps/bot/docs/architecture.md](apps/bot/docs/architecture.md).

## Docker

Cada app tiene su `Dockerfile` y la raíz un `docker-compose.yml`
(postgres + redis + migraciones + las 4 apps). Guía en
[docs/docker.md](docs/docker.md). En esta máquina no se ejecuta Docker:
las imágenes se validan en CI y se ejecutan en otra máquina.

## CI

Un workflow por app/paquete (`.github/workflows/ci-*.yml`) con filtros
de rutas: pipeline pnpm y, para las apps, `docker build` de su imagen.
El despliegue a VPS va aparte ([docs/vps.md](docs/vps.md)).
