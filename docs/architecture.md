# Arquitectura

Split se está migrando a **TypeScript** con **DDD + Clean Architecture** organizados
como **monolito modular**: un contexto por sistema del bot, con capas y regla
de dependencias estrictas. La migración sigue el patrón *strangler*: el código
nuevo nace en la arquitectura nueva y el legacy se mueve contexto a contexto
tras fachadas de compatibilidad, sin big-bang y sin romper el bot.

## Capas (dentro de cada módulo)

```
presentation/     discord.js / express: comandos, eventos, botones, rutas HTTP.
                      Solo traduce transporte ↔ casos de uso. Sin reglas de negocio.
application/      Casos de uso (escrituras) y finders (lecturas) + DTOs.
                      Orquesta el dominio a través de puertos.
domain/           Entidades, value objects, puertos (interfaces) y errores.
                      Puro TypeScript: cero imports de discord.js, Prisma o Express.
infrastructure/   Adaptadores: repositorios Prisma, gateways de Discord, schedulers.
```

**Regla de dependencias**: `presentation → application → domain ← infrastructure`.
El dominio no importa nada de fuera del módulo (salvo `src/shared/`).
 La composición (`src/composition.ts`) es el único lugar que cablea
puertos con adaptadores.

## Vocabulario

- **Módulo**: cada contexto (`moderation`, `levels`, …) con una interfaz pequeña
  (sus casos de uso) y la complejidad dentro. Profundo por defecto.
- **Costura (*seam*)**: los puertos del dominio (`*Repository`, `*Gateway`).
  Dos adaptadores (Prisma + fake en memoria) demuestran que la costura es real.
- **Finder**: lecturas agrupadas que no cambian estado (no son casos de uso).
- **Fachada**: clase JS temporal que conserva la API legacy delegando en casos
  de uso. Desaparece cuando su presentación migra a TS.

## Estructura

```
src/
  index.js                  Arranque (migrará a TS al final)
  composition.ts            Raíz de composición (cableado)
  shared/
    domain/                 Entity, ValueObject, errores, IDs con marca
    application/            UseCase, ILogger, IClock
    infrastructure/         LoggerAdapter, SystemClock, acceso Prisma tipado
  modules/<contexto>/
    domain/                 entidades, value-objects, ports.ts, errores
    application/            casos de uso, finders, dtos.ts
    infrastructure/         persistence/ (Prisma), discord/ (gateways)
    presentation/           (cuando el transporte de ese contexto migre)
  services/                 Fachadas JS legacy (delegan en casos de uso)
  commands/ events/ …       Presentación JS legacy
```

## Convenciones TypeScript

- `strict` + `erasableSyntaxOnly` (sin enums, namespaces ni *parameter properties*).
- `module/moduleResolution: nodenext`, paquete CommonJS: los imports relativos
  llevan extensión `.js` aunque el fichero sea `.ts`.
- Tipos con `import type` (regla de lint); `verbatimModuleSyntax` no se usa
  porque es incompatible con CJS+NodeNext.
- IDs de Discord como marcas (`GuildId`, `UserId`…): no intercambiables.
- Errores de dominio con `code` estable; los fallos esperados de Discord
  (DMs cerrados, ban inexistente) se devuelven como valores, no excepciones.

## Añadir un caso de uso

1. Modela en `domain/` (entidad/VO + método del puerto si falta).
2. Crea el caso de uso en `application/` recibiendo puertos por constructor.
3. Implementa el adaptador en `infrastructure/` (o reutiliza uno).
4. Cablea en `src/composition.ts`.
5. Cubre con tests usando dobles en memoria de los puertos.

## Tests

- Dominio/aplicación: `node:test` + `assert/strict`, fakes en memoria
  (ver `tests/moderation.test.ts`). Sin BD ni Discord.
- Utilidades puras: tests directos como hasta ahora.
- `npm test` usa `tsx` para convivir con `.ts`; `npm run typecheck`
  y `npm run build` validan tipos y el artefacto de producción (`dist/`).

## Estado de la migración

| Contexto | Dominio | Aplicación | Infraestructura | Presentación |
|---|---|---|---|---|
| shared kernel | ✅ | ✅ | ✅ | — |
| moderation (+tempbans) | ✅ | ✅ | ✅ | ⏳ fachada JS |
| automod | ⬜ | ⬜ | ⬜ | ⬜ JS |
| levels | ⬜ | ⬜ | ⬜ | ⬜ JS |
| economy | ⬜ | ⬜ | ⬜ | ⬜ JS |
| tickets | ⬜ | ⬜ | ⬜ | ⬜ JS |
| giveaways | ⬜ | ⬜ | ⬜ | ⬜ JS |
| suggestions | ⬜ | ⬜ | ⬜ | ⬜ JS |
| welcome/goodbye | ⬜ | ⬜ | ⬜ | ⬜ JS |
| logger | ⬜ | ⬜ | ⬜ | ⬜ JS |
| fun/roleplay/anime | ⬜ | ⬜ | ⬜ | ⬜ JS |
| dashboard web | ⬜ | ⬜ | ⬜ | ⬜ JS |

Deuda conocida (siguientes pasos): `cases.js`/`audit.js`/`modlog.js`
consultan Prisma desde presentación; la auto-acción se registra en cada
warn a partir del límite (comportamiento heredado, sin cambios).
