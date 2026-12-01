# Docker

> En la máquina de desarrollo de este repo **no se ejecuta Docker**:
> los Dockerfiles y el compose son código que se valida en CI
> (`docker build` por app) y se ejecuta en otra máquina.
> Para producción en VPS, ver [vps.md](vps.md).

## Puesta en marcha (otra máquina con Docker)

```bash
cp .env.example .env   # rellenar secretos y credenciales de Discord
docker compose up -d --build
```

Servicios y puertos:

| Servicio   | Puerto local | Contenido                        |
| ---------- | ------------ | -------------------------------- |
| dashboard  | 8080         | Vite + nginx (`/api` proxied)    |
| landing    | 8081         | Next estático + nginx            |
| api        | 3000         | NestJS (`/health`, `/ready`)     |
| bot        | —            | discord.js (sin HTTP)            |
| postgres   | —            | Postgres 16 (volumen `pgdata`)   |
| redis      | —            | Redis 7 con AOF (`redisdata`)    |

El servicio `migrate` aplica `prisma migrate deploy` una vez por
`up` y termina; `api` y `bot` esperan a que complete con éxito.

```bash
docker compose logs -f api bot   # seguir logs
docker compose down              # parar (conserva volúmenes)
docker compose down -v           # parar y borrar datos locales
```

## Notas

- Las imágenes de `api`/`bot` copian el workspace construido: son
  grandes a cambio de no depender de trucos de empaquetado. Adelgazar
  con `pnpm deploy` queda como trabajo futuro.
- El dashboard consume la API en mismo origen (`/api` → `api:3000`
  vía nginx), por eso `VITE_API_URL` va vacío. `TRUST_PROXY=uniquelocal`
  permite que el rate-limit vea la IP real tras el proxy.
- OAuth2 contra Discord necesita una `PUBLIC_URL` pública: en local
  el login no completa sin un túnel (el resto sí funciona).
- Un `DISCORD_TOKEN` inválido hace que `bot` reintente en bucle
  (`restart: unless-stopped`): es el comportamiento esperado hasta
  configurar el token real.
