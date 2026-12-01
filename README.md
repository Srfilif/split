# Split (monorepo)

Plataforma del bot de Discord: bot + API + dashboard + landing.

Requiere **Node.js 20+** y **pnpm 10+**.

```bash
pnpm install          # instala todo el workspace
pnpm db:generate      # genera el cliente Prisma (necesita DATABASE_URL)
pnpm typecheck        # tipos en todas las apps
pnpm lint             # lint en todas las apps
pnpm test             # tests en todas las apps
pnpm build            # build en todas las apps
pnpm dev:bot          # bot en desarrollo
```

Usa los comandos de la raíz (Turbo ordena los builds entre paquetes).
`pnpm --filter <paquete> <comando>` suelto exige haber construido antes
sus dependencias (`@split/core`, `@split/contracts`...).

`db:generate`/`db:validate` leen `DATABASE_URL` del entorno o de un `.env`
junto al paquete (`packages/core/.env`, `apps/bot/.env`, `apps/api/.env`;
hay `.env.example` en cada sitio). Solo generan código, no conectan a la BD.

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
