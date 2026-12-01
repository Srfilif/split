# @split/dashboard

Dashboard web (React + Vite) para configurar Split. Habla solo con `apps/api`;
sin secretos ni acceso a BD. Las respuestas se validan con `@split/contracts`.

```bash
cp .env.example .env    # VITE_API_URL (vacío = mismo origen)
pnpm --filter @split/dashboard dev     # http://localhost:5173 (proxya /api y /auth)
```

En dev, Vite proxya `/api` y `/auth` a `http://localhost:3000`, así que la API
y el dashboard comparten origen y las cookies funcionan sin CORS.

## Rutas

```text
/login                    entrada con Discord (redirige a la API)
/guilds                   servidores gestionables (bot dentro primero)
/guilds/:id               resumen: estructura + estado de los 9 módulos
/guilds/:id/modules/:mod  formulario del módulo generado desde su esquema
/dashboard               compat: la API redirige aquí tras el OAuth
```

## Arquitectura

- `src/api/client.ts`: fetch con `credentials: include`, parseo con contratos
  y `ApiError` tipado (`UNAUTHORIZED`, `VALIDATION_ERROR`...). Un 401 en
  cualquier query invalida la sesión y redirige a `/login`.
- `src/api/queries.ts`: TanStack Query (sesión, guilds, overview, módulos).
- `src/features/modules/`: formularios generados desde los descriptores de
  `GET /api/modules` (mismos tipos que el backend valida). Editores a medida
  solo para `levelRewards`, `shopItems` y `loggerConfigs`.
- Sin `useEffect`: estado de servidor en queries, estado de formulario local.

## Producción

Es una SPA: el servidor debe devolver `index.html` en rutas desconocidas
(fallback) para que la recarga en `/guilds/...` funcione.
