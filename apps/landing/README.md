# @split/landing

Landing pública de Split (Next.js con export estático). Lee solo los endpoints
públicos de la API; sin sesión ni BD.

```bash
cp .env.example .env    # API_URL (build) y NEXT_PUBLIC_* (navegador)
pnpm --filter @split/landing dev      # http://localhost:5117
pnpm --filter @split/landing build    # genera out/ (no falla sin API)
```

## Datos

- **Build**: `app/page.tsx` pide `meta`, `stats` y `commands` una vez y los
  hornea en el HTML (bueno para SEO). Todo se valida con `@split/contracts`.
- **Runtime**: `StatsBar` refresca `/api/public/stats` en el navegador cada
  minuto partiendo de los valores del build.
- **Sin API**: cada getter cae a un fallback y el build sigue verde; la página
  muestra estados vacíos honestos en vez de romperse.

## Despliegue

`output: 'export'` genera `out/` lista para cualquier hosting estático
(Vercel, Netlify, Nginx...). Define `NEXT_PUBLIC_API_URL` (y
`NEXT_PUBLIC_DASHBOARD_URL`) en el entorno de build de producción.
