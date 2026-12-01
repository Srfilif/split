# @split/landing

Sitio público de Split: presentación del bot, catálogo de comandos y una página por característica.
Next.js (App Router) con export estático, i18n (es/en), tema claro/oscuro y detección de sesión del dashboard.

```bash
cp .env.example .env
pnpm --filter @split/landing dev      # http://localhost:5117
pnpm --filter @split/landing build    # genera out/ (no falla sin API)
```

## Rutas

| Ruta                          | Contenido                                              |
| ----------------------------- | ------------------------------------------------------ |
| `/`                           | Redirige a `/es/` o `/en/` (idioma guardado o del navegador) |
| `/{locale}/`                  | Presentación: hero, características, dashboard, creador, FAQ |
| `/{locale}/features/`         | Índice de características                              |
| `/{locale}/features/{slug}/`  | Detalle de cada característica                         |
| `/{locale}/commands/`         | Explorador de comandos con búsqueda y argumentos       |
| `/{locale}/privacy/`, `/terms/` | Textos legales                                       |
| `/sitemap.xml`, `/robots.txt` | SEO (con `hreflang` entre idiomas)                     |

## Textos (i18n)

Viven en `messages/es.json` y `messages/en.json`. `es.json` define la estructura: si `en.json`
no la cumple, no compila, y un test comprueba las mismas claves y el mismo número de elementos
por lista. Para una característica nueva: añade su `slug` en `lib/features.ts` y sus textos en ambos idiomas.

## Datos

- **Comandos**: `data/commands.json`, generado desde el código del bot. Regenéralo con
  `pnpm --filter @split/bot commands:export`; un test del bot falla si está desactualizado.
- **Build**: pide `meta` (enlace de invitación) y `stats` a la API una vez y los hornea en el HTML. Si la API no responde usa fallbacks y el build sigue verde.
- **Navegador**: `LiveStats` refresca `/api/public/stats` cada minuto, y `SessionMenu` consulta `/auth/me` con cookies
  para mostrar "Gestionar" y el perfil si hay sesión en el dashboard. Ambos necesitan `NEXT_PUBLIC_API_URL`
  y que la API permita este origen en `CORS_ORIGINS` (con credenciales).
- **Tema**: un script en `<head>` fija el tema antes del primer pintado; se guarda en `localStorage`.

## Despliegue

`output: 'export'` genera `out/` (nginx de la imagen). Las URLs se incrustan en el build:
define `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_URL` y `NEXT_PUBLIC_DASHBOARD_URL`
(en CI, las variables `SITE_URL`, `API_PUBLIC_URL` y `DASHBOARD_PUBLIC_URL`; ver `docs/vps.md`).
