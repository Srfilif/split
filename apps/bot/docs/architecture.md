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
El dominio no importa nada de fuera del módulo (salvo el kernel `shared/`).
Cada contexto expone una factoría (`create<Contexto>Module`) que cablea
puertos con adaptadores; `apps/bot/src/composition.ts` conserva la de
moderación para el bot.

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
packages/core/src/
  shared/
    domain/                 Entity, ValueObject, errores, IDs con marca
    application/            UseCase, ILogger, IClock
    infrastructure/         SystemClock (LoggerAdapter y Prisma legacy siguen en el bot)
  <contexto>/
    domain/                 entidades, value-objects, ports.ts, errores
    application/            casos de uso, finders, dtos.ts
    infrastructure/         persistence/ (Prisma)
    <contexto>-module.ts    factoría del contexto
apps/bot/src/
  index.ts                  Arranque y shutdown elegante
  composition.ts            Raíz de composición del bot (moderación + gateway Discord)
  modules/moderation/infrastructure/discord/  gateways de Discord
  shared/infrastructure/    LoggerAdapter, acceso Prisma legacy
  services/                 Fachadas JS (delegan en casos de uso)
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
  (ver `packages/core/tests/`). Sin BD ni Discord.
- Utilidades puras: tests directos como hasta ahora.
- `pnpm test` usa `tsx` para convivir con `.ts`; `pnpm typecheck`
  y `pnpm build` (vía Turbo) validan tipos y los artefactos.

## Estado de la migración

| Contexto | Dominio | Aplicación | Infraestructura | Presentación |
|---|---|---|---|---|
| shared kernel | ✅ | ✅ | ✅ | — |
| moderation (+tempbans) | ✅ | ✅ | ✅ | ✅ fachada TS |
| economy | ✅ | ✅ | ✅ | ✅ fachada TS |
| levels | ✅ | ✅ | ✅ | ✅ fachada TS |
| giveaways | ✅ | ✅ | ✅ | ✅ fachada TS |
| automod | ✅ detección pura | ⬜ | ⬜ | ⬜ JS |
| tickets | ✅ | ✅ | ✅ | ✅ fachada TS |
| suggestions | ✅ | ✅ | ✅ | ✅ fachada TS |
| welcome/goodbye | ✅ | ✅ | ✅ | ✅ fachada TS |
| logger | ✅ | ✅ | ✅ | ✅ fachada TS |
| fun/roleplay/anime/general/utils | n/a (presentación + utils puros) | — | — | ✅ TS |
| dashboard web | ✅ contratos | ✅ servicios API | ✅ stores | ✅ API NestJS |

Deuda conocida (siguientes pasos): `cases.ts`/`audit.ts`/`modlog.ts`
consultan Prisma desde presentación (cliente compartido); la auto-acción se registra en cada
warn a partir del límite (comportamiento heredado, sin cambios).
