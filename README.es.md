<p align="center"><img src="docs/brand/readme-banner.png" alt="Split" width="100%"></p>

<p align="center">
  <a href="README.md">English</a> · <b>Español</b>
</p>

# Split

[![CI bot](https://github.com/srfilif/split/actions/workflows/ci-bot.yml/badge.svg)](https://github.com/srfilif/split/actions/workflows/ci-bot.yml)
[![CI api](https://github.com/srfilif/split/actions/workflows/ci-api.yml/badge.svg)](https://github.com/srfilif/split/actions/workflows/ci-api.yml)
[![CI dashboard](https://github.com/srfilif/split/actions/workflows/ci-dashboard.yml/badge.svg)](https://github.com/srfilif/split/actions/workflows/ci-dashboard.yml)
[![CI landing](https://github.com/srfilif/split/actions/workflows/ci-landing.yml/badge.svg)](https://github.com/srfilif/split/actions/workflows/ci-landing.yml)
[![CodeQL](https://github.com/srfilif/split/actions/workflows/codeql.yml/badge.svg)](https://github.com/srfilif/split/actions/workflows/codeql.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6)
![Node](https://img.shields.io/badge/node-%E2%89%A520-339933)
[![Licencia: MIT](https://img.shields.io/badge/licencia-MIT-green)](LICENSE)

**Plataforma de Discord todo en uno y de código abierto.** Split reemplaza una pila de bots de un solo propósito
por un sistema bien construido: moderación, niveles, economía, tickets, formularios, verificación y más,
configurado desde un dashboard web en lugar de comandos de memoria.

También es un ejemplo de cómo estructurar un producto real: un monorepo TypeScript con bot de Discord, API REST,
dashboard en React y un sitio estático en Next.js, que comparten un núcleo de dominio y contratos tipados.

<p align="center"><img src="docs/screenshots/landing.jpg" alt="Landing de Split" width="100%"></p>

## Funciones

| Área | Qué incluye |
| --- | --- |
| **Moderación** | Warns con acciones automáticas, ban / kick / timeout / tempban, purge, casos numerados, historial y estadísticas de moderadores |
| **AutoMod y Antiraid** | Filtros de invitaciones, enlaces, palabras, spam, menciones y emojis; detección de raids con ventana deslizante y alerta, silencio o expulsión |
| **Niveles y XP** | XP por mensajes y voz, tarjetas de rango diseñables, clasificaciones, recompensas de rol acumulables |
| **Economía** | Cartera y banco, rachas diarias, trabajo, tienda con roles, transacciones auditables |
| **Tickets** | Varios paneles por servidor, preguntas previas, asignación, transcripciones y registros |
| **Formularios** | Postulaciones, apelaciones de baneo y formularios propios, con flujo de revisión para el staff |
| **Verificación y autoroles** | Verificación por botón o captcha, edad mínima de cuenta, autoroles temporizados |
| **Bienvenidas e invitaciones** | Mensajes y tarjetas de bienvenida y despedida, seguimiento de quién invitó a quién |
| **Comunidad** | Sorteos, encuestas, sugerencias, starboard, reaction roles, menús de roles, comandos personalizados, voz temporal |
| **Registros** | Más de 25 eventos del servidor en los canales que elijas |

116 comandos slash, en español e inglés. Explóralos todos en la landing (`/commands`).

## Capturas

| Resumen del dashboard | Paneles de tickets |
| --- | --- |
| ![Resumen del dashboard](docs/screenshots/dashboard-overview.jpg) | ![Paneles de tickets](docs/screenshots/dashboard-tickets.jpg) |

| Explorador de comandos |
| --- |
| ![Explorador de comandos](docs/screenshots/commands.jpg) |

## Arquitectura

DDD con Clean Architecture. La lógica de negocio vive en `packages/core`, dividida en contextos. Cada contexto
separa `domain` (puro) de `application` (casos de uso sobre puertos) e `infrastructure` (Prisma, Redis, BullMQ).
La dependencia apunta siempre al dominio y **ESLint lo impone**. Bot, API y dashboard son adaptadores delgados.

```mermaid
flowchart LR
  Discord --> Bot
  Browser --> Dashboard --> API
  Landing -.-> API
  Bot --> Core
  API --> Core
  subgraph Core[packages/core]
    direction TB
    Infra[infrastructure] --> App[application] --> Domain[domain]
  end
  Core --> PG[(PostgreSQL)]
  Core --> Redis[(Redis)]
```

Las decisiones están en [docs/adr](docs/adr).

| | Tecnología |
| --- | --- |
| Bot | Node.js, discord.js 14 (Components V2), @napi-rs/canvas |
| API | NestJS, sesiones con OAuth2 de Discord, contratos validados con Zod |
| Dashboard | React, Vite, Tailwind |
| Landing | Next.js App Router (export estático), i18n es/en, temas claro y oscuro |
| Datos | PostgreSQL + Prisma, Redis + BullMQ |
| Herramientas | pnpm workspaces, Turborepo, TypeScript estricto, ESLint, Husky + commitlint |

## Puesta en marcha

Requiere **Node.js 20+** y **pnpm 10+**.

```bash
pnpm install
cp apps/bot/.env.example apps/bot/.env      # añade tu token de Discord y DATABASE_URL
cp apps/api/.env.example apps/api/.env
pnpm db:generate
pnpm db:migrate
pnpm dev                                    # bot, API, dashboard y landing
```

En desarrollo no hace falta Redis: el bot y la API comparten una caché en memoria respaldada por un archivo.
Producción usa Redis y Docker, ver [docs/docker.md](docs/docker.md) y [docs/vps.md](docs/vps.md).

| Comando | Para qué |
| --- | --- |
| `pnpm typecheck` / `lint` / `test` / `build` | Ejecuta la comprobación en todos los paquetes, ordenada por Turbo |
| `pnpm dev:bot` / `dev:api` / `dev:dashboard` / `dev:landing` | Arranca un solo servicio |
| `pnpm --filter @split/bot commands:export` | Regenera el catálogo de comandos que usa la landing |

Activa los intents privilegiados **Server Members** y **Message Content** en el portal de desarrolladores de Discord.

## Estructura

```text
apps/
  bot/          bot discord.js
  api/          API NestJS
  dashboard/    dashboard React + Vite
  landing/      sitio Next.js (presentación, explorador de comandos, una página por función)
packages/
  core/         dominio, casos de uso e infraestructura (DDD) + esquema Prisma
  contracts/    esquemas Zod y DTOs compartidos por la API y el dashboard
  config/       validación tipada del entorno
  brand/        logo, iconos y tipografías
```

## Calidad

- TypeScript estricto en todo el monorepo; un workflow de CI por app, más CodeQL y Dependabot.
- Los casos de uso se prueban con fakes de sus puertos; la API tiene tests de extremo a extremo con adaptadores en memoria.
- Commits convencionales, comprobados por un hook que ejecuta tipos, lint, tests y build.

## Hoja de ruta

- [ ] Mensajes programados y fijos (sticky)
- [ ] Notificaciones de Twitch y YouTube
- [ ] Modmail
- [ ] Recompensas por invitaciones
- [ ] Herramienta para que el dueño borre los datos de un servidor bajo demanda

Las ideas y los reportes de errores son bienvenidos en los [issues](https://github.com/srfilif/split/issues).

## Contribuir

Lee primero [CONTRIBUTING.md](CONTRIBUTING.md). Para temas de seguridad, ver [SECURITY.md](SECURITY.md).

## Autor

Creado por **[SrFilif](https://www.srfilif.dev)** ([GitHub](https://github.com/SrFilif)). Publicado bajo la
[licencia MIT](LICENSE).
