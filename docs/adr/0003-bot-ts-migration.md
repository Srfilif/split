# ADR 0003 — Migración del bot a TypeScript

**Estado:** aceptada (deuda abierta)

**Contexto.** El bot nació en JavaScript (CommonJS). Todo el repositorio es ahora TypeScript.

**Decisión.** Conversión completa de `apps/bot/src` y `tests`. Comandos y eventos se cargan
dinámicamente con `utils/load-module.ts`. Para la migración se desactivó `noImplicitAny` solo en el bot
y `no-explicit-any` se reporta como *warning*.

**Deuda.** Reducir los `any` por carpeta (empezando por `services/`), tipar `interaction` con
`ChatInputCommandInteraction` y activar `noImplicitAny` en el bot.
