# @split/bot

Bot de Discord de Split (discord.js 14, TypeScript). Es un adaptador delgado: la lógica de negocio vive en
`packages/core` y la configuración se edita desde el dashboard.

Visión general, arranque y arquitectura: [README principal](../../README.md).
Diseño interno del bot: [docs/architecture.md](docs/architecture.md).

## Desarrollo

```bash
cp .env.example .env            # DISCORD_TOKEN, CLIENT_ID y DATABASE_URL
pnpm --filter @split/bot dev    # modo desarrollo (sin Redis ni Docker)
pnpm --filter @split/bot test
```

Activa los intents privilegiados **Server Members** y **Message Content** en el
[portal de desarrolladores](https://discord.com/developers/applications).

## Scripts

| Script | Qué hace |
| --- | --- |
| `dev` / `start` | Arranca el bot (desarrollo / compilado) |
| `start:sharded` | Arranca con sharding (`SHARD_COUNT` opcional) |
| `deploy` | Registra los comandos slash en Discord |
| `commands:export` | Regenera `apps/landing/data/commands.json`; un test falla si queda desactualizado |

## Comandos

Los comandos viven en `src/commands/<categoría>/<nombre>.ts`; `loadModule` los carga al arrancar.
El catálogo completo, con argumentos y permisos, está en la landing (`/commands`), generado desde este código,
así que no se duplica aquí.

## Operación

- **Métricas:** define `METRICS_PORT` y expón `/metrics` (Prometheus) por shard.
- **Errores:** define `SENTRY_DSN` para reportarlos a Sentry (sin efecto si falta).
- **Dev sin Redis:** el bot y la API comparten una caché en un archivo temporal para que las estadísticas lleguen al dashboard.
