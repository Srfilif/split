# Contribuir

## Requisitos
Node >= 20, pnpm >= 10, PostgreSQL y Redis (ver `docker-compose.yml`).

## Flujo
```bash
pnpm install
pnpm db:generate
pnpm typecheck && pnpm lint && pnpm test   # deben pasar antes de abrir PR
```

## Arquitectura (obligatorio)
- Lógica de negocio en `packages/core/src/<contexto>/{domain,application,infrastructure}`.
- `domain` es puro: no importa `application`, `infrastructure`, Prisma ni discord.js (lo impone ESLint).
- `application` depende de puertos (interfaces) definidos en `domain`; no de implementaciones.
- `apps/*` son adaptadores delgados: parsean la entrada, llaman a un caso de uso y presentan el resultado.
- Código nuevo en TypeScript. Cada caso de uso lleva test con fakes de los puertos.

## Commits
Conventional Commits: `feat(core): ...`, `fix(bot): ...`, `chore: ...`, `docs: ...`.
