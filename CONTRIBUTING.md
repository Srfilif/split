# Contributing / Contribuir

Thanks for helping. Spanish version below. / Versión en español más abajo.

## Setup

Requires Node.js 20+ and pnpm 10+. PostgreSQL is needed; Redis and Docker are not needed in development.

```bash
pnpm install
cp apps/bot/.env.example apps/bot/.env && cp apps/api/.env.example apps/api/.env
pnpm db:generate && pnpm db:migrate
pnpm dev
```

Before opening a pull request, these must pass:

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

## Architecture rules

- Business logic lives in `packages/core/src/<context>/{domain,application,infrastructure}`.
- `domain` is pure: it never imports `application`, `infrastructure`, Prisma or discord.js (ESLint enforces it).
- `application` depends on ports (interfaces) defined in `domain`, never on implementations.
- `apps/*` are thin adapters: parse input, call a use case, present the result.
- New code is TypeScript (strict, no `any`). Every use case has a test with fakes of its ports.
- Dashboard configuration shapes are Zod schemas in `packages/contracts`, shared by API and dashboard.
- Adding a command: create it in `apps/bot/src/commands/<category>/`, then run
  `pnpm --filter @split/bot commands:export` so the landing catalog stays current (a test checks it).
- Landing texts live in `apps/landing/messages/{es,en}.json`; both languages must have the same keys.

## Commits and pull requests

[Conventional Commits](https://www.conventionalcommits.org): `feat(bot): ...`, `fix(api): ...`, `docs: ...`.
A pre-commit hook runs the checks above and commitlint. Keep pull requests focused and describe the why.

## Español

Requiere Node.js 20+ y pnpm 10+. Necesitas PostgreSQL; en desarrollo no hacen falta Redis ni Docker.
Antes de abrir un pull request deben pasar `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.
Las reglas de arquitectura, de comandos nuevos y de commits son las de arriba. Los textos de la landing
van en los dos idiomas, y los comandos nuevos requieren regenerar el catálogo con `commands:export`.
