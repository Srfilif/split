# Despliegue en VPS

Objetivo: un VPS con Docker donde `git push` a `main` despliega solo.
Las imágenes se construyen en CI (GHCR) y el servidor las descarga.

## 1. Requisitos

- VPS con Ubuntu 24.04 (2 GB de RAM mínimo) y Docker instalado.
- Tres registros DNS apuntando al VPS, por ejemplo:
  `split.tudominio.com` (landing), `dash.tudominio.com` (dashboard),
  `api.tudominio.com` (API). Caddy emite el TLS solo.

## 2. Servidor: base

```bash
# Firewall: solo SSH + HTTP(S)
ufw allow 22/tcp && ufw allow 80/tcp && ufw allow 443/tcp && ufw enable

git clone <tu-repo> /opt/split
cd /opt/split
```

## 3. Servidor: `.env`

Crear `/opt/split/.env` (permisos `600`):

```bash
# Registro de imágenes (owner de GitHub EN MINÚSCULAS)
GH_OWNER=tu-usuario
TAG=latest

# Dominios (deben resolver al VPS antes del primer up)
LANDING_HOST=split.tudominio.com
DASHBOARD_HOST=dash.tudominio.com
API_HOST=api.tudominio.com

# Base de datos y sesiones
POSTGRES_PASSWORD=<aleatoria-larga>
SESSION_SECRET=<al-menos-32-caracteres>

# Discord (https://discord.com/developers/applications)
DISCORD_CLIENT_ID=
DISCORD_CLIENT_SECRET=
DISCORD_TOKEN=
BOT_TOKEN=

# URLs públicas (las usa OAuth2 y el frontend)
CORS_ORIGINS=https://dash.tudominio.com,https://split.tudominio.com
FRONTEND_URL=https://dash.tudominio.com
PUBLIC_URL=https://api.tudominio.com

# Bot
LOG_LEVEL=info
OWNER_IDS=
```

## 4. Servidor: acceso a GHCR

Las imágenes son privadas por defecto; el servidor necesita leerlas
una vez (PAT con permiso `read:packages`):

```bash
echo <PAT> | docker login ghcr.io -u <tu-usuario> --password-stdin
```

(Alternativa: marcar los 4 paquetes `split-*` como públicos en GitHub
y saltar este paso.)

## 5. Primera subida

1. `git push` a `main` (o lanza `Deploy VPS` a mano): CI construye
   y sube las 4 imágenes a GHCR.
2. En el servidor:

```bash
cd /opt/split
docker compose -f docker-compose.yml -f docker-compose.prod.yml pull
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

Desde entonces, cada `push` a `main` redespliega solo vía SSH.

## 6. CI: secretos del despliegue

En el repo → Settings → Secrets → Actions:

| Secreto        | Contenido                                  |
| -------------- | ------------------------------------------ |
| `VPS_HOST`     | IP o nombre del VPS                        |
| `VPS_USER`     | usuario con Docker (p. ej. `deploy`)       |
| `VPS_SSH_KEY`  | clave privada ed25519 (sin passphrase)     |
| `VPS_SSH_PORT` | opcional; por defecto 22                   |

La clave pública correspondiente va en `~/.ssh/authorized_keys` del
servidor. El usuario debe poder usar Docker sin sudo o ser root.

### Variables de la landing

La landing es un sitio estático: sus URLs se incrustan al construir la imagen en CI.
En el repo → Settings → Variables → Actions (variables, no secretos):

| Variable                | Ejemplo                       | Para qué                                            |
| ----------------------- | ----------------------------- | --------------------------------------------------- |
| `SITE_URL`              | `https://split.tudominio.com` | URL canónica, sitemap e imágenes de previsualización |
| `API_PUBLIC_URL`        | `https://api.tudominio.com`   | Estadísticas del bot y detección de sesión           |
| `DASHBOARD_PUBLIC_URL`  | `https://dash.tudominio.com`  | Enlaces "Gestionar" y "Dashboard"                    |

Sin `API_PUBLIC_URL` la landing no podrá cargar las estadísticas ni saber si hay sesión.
Para detectar la sesión, `CORS_ORIGINS` (sección 3) debe incluir el origen de la landing; la
cookie del dashboard se envía entre subdominios del mismo sitio.

## 7. Operación

```bash
cd /opt/split
F="-f docker-compose.yml -f docker-compose.prod.yml"
docker compose $F logs -f api bot        # logs
docker compose $F ps                     # estado
docker compose $F up -d --no-deps api    # reiniciar un servicio

# Rollback a un despliegue anterior (SHA visible en GHCR/CI)
TAG=<sha> docker compose $F pull api bot dashboard landing
TAG=<sha> docker compose $F up -d

# Copia de Postgres (volumen split_pgdata)
docker run --rm -v split_pgdata:/var/lib/postgresql/data \
  -v /opt/backups:/backups ubuntu:24.04 \
  tar -czf /backups/pgdata-$(date +%F).tar.gz -C /var/lib/postgresql/data .
```

## 8. Notas

- `migrate` corre en cada `up` y aplica migraciones pendientes antes
  de arrancar `api`/`bot`; es idempotente.
- El login de Discord usa `PUBLIC_URL` como callback: debe ser la
  URL pública https de la API y estar dada de alta en el portal de
  Discord (OAuth2 → Redirects).
- Caddy renueva los certificados solo; no hay cron que configurar.
