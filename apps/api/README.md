# @split/api

API backend (NestJS): auth con Discord (OAuth2 + sesiones en cookie), endpoints
públicos y configuración por guild. Consume `@split/core` (casos de uso),
`@split/contracts` (validación Zod) y `@split/config` (env).

```bash
cp .env.example .env        # edita los valores
pnpm --filter @split/api run db:generate   # o pnpm db:generate en la raíz
pnpm --filter @split/api dev               # desarrollo (tsx watch)
```

## Rutas (fase 2)

```text
GET  /health                         liveness (sin auth)
GET  /ready                          readiness con ping a la BD
GET  /api/public/meta|stats|commands públicos (stats/catálogo offline hasta fase 6)
GET  /auth/login                     redirige a Discord
GET  /auth/callback                  crea sesión y redirige al dashboard
POST /auth/logout                    destruye sesión
GET  /auth/me                        usuario de la sesión
GET  /api/guilds                     gestionables, con bot dentro primero
GET  /api/guilds/:id/overview        guild + estructura + las 9 configs
GET  /api/modules                    descriptores de los 9 módulos
GET  /api/guilds/:id/:module         leer config (guard: sesión + Manage Guild + bot dentro)
PUT  /api/guilds/:id/:module         escribir config (PUT parcial validado con Zod)
```

Todos los errores salen como sobre `{ error, code, details?, botIn? }`
(ver `@split/contracts`).

## Convenciones

- `@Inject()` explícito en **todos** los parámetros de constructor: `tsx`/`esbuild`
  no emite `emitDecoratorMetadata` y la inyección por tipo falla en dev/tests.
- Sin `class-validator`: toda validación entra por esquemas Zod de
  `@split/contracts` (pipe `ZodValidationPipe`).
- Puertos tras `Symbol` (`SESSION_STORE`, `DISCORD_OAUTH`, `BOT_STATS`...):
  los e2e los sustituyen con dobles; la fase 6 pondrá adaptadores Redis.
- E2E con `light-my-request` (inyección en proceso, sin `listen` TCP):
  funcionan en CI, en local y en sandboxes sin red.

## Redis

La API exige Redis (`REDIS_URL`, versión ≥ 6.2 por `GETDEL`):

- Sesiones OAuth (TTL deslizante de 7 días) y estados de un solo uso.
- Caché de guilds (viaja dentro de la sesión, 60 s).
- Rate limit con ventana deslizante (sin Redis deja pasar: fail open).
- Stats y catálogo que publica el bot (`split:bot:*`; degradan a offline/vacío).

En local, levántalo con el compose del repo o cualquier Redis; los tests usan
dobles en memoria y no lo necesitan.

## Pendiente

- Cola API → bot (anuncios): el puerto `IJobQueue` existe en `@split/core`,
  sin consumidores todavía. No se añadió bus de eventos por el mismo motivo.
- Los sweeps del bot (tempbans, giveaways) corren como jobs repetibles BullMQ.
