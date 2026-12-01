# ADR 0002 — Monorepo pnpm + Turborepo

**Estado:** aceptada

**Decisión.** Un solo repositorio con workspaces pnpm; Turborepo ordena `build/typecheck/lint/test`
entre paquetes (`core` y `contracts` se construyen antes que las apps) y cachea resultados.
Un workflow de CI por app con filtro de rutas.

**Consecuencias.** Contratos tipados compartidos (`@split/contracts`, Zod) entre API, bot y dashboard
y cambios atómicos entre capas.
