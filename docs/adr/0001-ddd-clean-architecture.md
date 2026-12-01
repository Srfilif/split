# ADR 0001 — DDD + Clean Architecture en `packages/core`

**Estado:** aceptada

**Contexto.** El bot, la API y el dashboard comparten reglas de negocio (economía, moderación, niveles...).
Duplicarlas en cada app genera divergencias.

**Decisión.** La lógica vive en `packages/core`, un bounded context por carpeta con capas
`domain` → `application` → `infrastructure`. Las dependencias solo apuntan hacia el dominio;
la persistencia y los frameworks se inyectan como puertos (SOLID: D de inversión de dependencias).
Reglas `no-restricted-imports` en ESLint impiden que `domain`/`application` importen
infraestructura, Prisma o discord.js.

**Consecuencias.** Los casos de uso se prueban con dobles en memoria, sin Discord ni base de datos.
Las apps (`apps/*`) son adaptadores de presentación. Coste: más ficheros y composition roots explícitos.
