<p align="center"><img src="docs/brand/readme-banner.png" alt="Split" width="100%"></p>

<p align="center">
  <b>English</b> · <a href="README.es.md">Español</a>
</p>

# Split

[![CI bot](https://github.com/srfilif/split/actions/workflows/ci-bot.yml/badge.svg)](https://github.com/srfilif/split/actions/workflows/ci-bot.yml)
[![CI api](https://github.com/srfilif/split/actions/workflows/ci-api.yml/badge.svg)](https://github.com/srfilif/split/actions/workflows/ci-api.yml)
[![CI dashboard](https://github.com/srfilif/split/actions/workflows/ci-dashboard.yml/badge.svg)](https://github.com/srfilif/split/actions/workflows/ci-dashboard.yml)
[![CI landing](https://github.com/srfilif/split/actions/workflows/ci-landing.yml/badge.svg)](https://github.com/srfilif/split/actions/workflows/ci-landing.yml)
[![CodeQL](https://github.com/srfilif/split/actions/workflows/codeql.yml/badge.svg)](https://github.com/srfilif/split/actions/workflows/codeql.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6)
![Node](https://img.shields.io/badge/node-%E2%89%A520-339933)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

**An open-source, all-in-one Discord platform.** Split replaces a stack of single-purpose bots with one
well-engineered system: moderation, levels, economy, tickets, forms, verification and more, configured from
a web dashboard instead of memorized commands.

It is also a showcase of how to structure a real product: a TypeScript monorepo with a Discord bot, a REST API,
a React dashboard and a static Next.js site, sharing one domain core and typed contracts.

<p align="center"><img src="docs/screenshots/landing.jpg" alt="Split landing page" width="100%"></p>

## Features

| Area | What you get |
| --- | --- |
| **Moderation** | Warns with auto-actions, ban / kick / timeout / tempban, purge, numbered cases, history and moderator stats |
| **AutoMod and Antiraid** | Invite, link, word, spam, mention and emoji filters; sliding-window raid detection with alert, mute or kick |
| **Levels and XP** | Message and voice XP, rank cards you design, leaderboards, stackable role rewards |
| **Economy** | Wallet and bank, daily streaks, work, shop with role items, auditable transactions |
| **Tickets** | Several panels per server, pre-ticket questions, claiming, transcripts, logs |
| **Forms** | Applications, ban appeals and custom forms, with a review flow for staff |
| **Verification and autoroles** | Button or captcha verification, minimum account age, timed autoroles |
| **Welcome and invites** | Welcome / goodbye messages and image cards, who-invited-whom tracking |
| **Community** | Giveaways, polls, suggestions, starboard, reaction roles, role menus, custom commands, temp voice |
| **Logger** | 25+ server events logged to the channels you choose |

116 slash commands, in Spanish and English. Browse them all on the landing page (`/commands`).

## Screenshots

| Dashboard overview | Ticket panels |
| --- | --- |
| ![Dashboard overview](docs/screenshots/dashboard-overview.jpg) | ![Ticket panels](docs/screenshots/dashboard-tickets.jpg) |

| Command explorer |
| --- |
| ![Command explorer](docs/screenshots/commands.jpg) |

## Architecture

DDD with Clean Architecture. Business logic lives in `packages/core`, split into bounded contexts. Each context
separates `domain` (pure) from `application` (use cases over ports) and `infrastructure` (Prisma, Redis,
BullMQ). Dependencies always point to the domain, and **ESLint enforces it**. The bot, API and dashboard are
thin adapters.

```mermaid
flowchart LR
  Discord --> Bot
  Browser --> Dashboard --> API
  Landing -.-> API
  Bot --> Core
  API --> Core
  subgraph Core[packages/core]
    direction TB
    Infra[infrastructure] --> App[application] --> Domain[domain]
  end
  Core --> PG[(PostgreSQL)]
  Core --> Redis[(Redis)]
```

Decisions are recorded in [docs/adr](docs/adr).

| | Stack |
| --- | --- |
| Bot | Node.js, discord.js 14 (Components V2), @napi-rs/canvas |
| API | NestJS, Discord OAuth2 sessions, Zod-validated contracts |
| Dashboard | React, Vite, Tailwind |
| Landing | Next.js App Router (static export), i18n es/en, light and dark themes |
| Data | PostgreSQL + Prisma, Redis + BullMQ |
| Tooling | pnpm workspaces, Turborepo, strict TypeScript, ESLint, Husky + commitlint |

## Quick start

Requires **Node.js 20+** and **pnpm 10+**.

```bash
pnpm install
cp apps/bot/.env.example apps/bot/.env      # add your Discord token and DATABASE_URL
cp apps/api/.env.example apps/api/.env
pnpm db:generate
pnpm db:migrate
pnpm dev                                    # bot, API, dashboard and landing
```

In development no Redis is needed: the bot and API share a file-backed in-memory cache. Production uses Redis
and Docker, see [docs/docker.md](docs/docker.md) and [docs/vps.md](docs/vps.md).

| Command | Purpose |
| --- | --- |
| `pnpm typecheck` / `lint` / `test` / `build` | Run a check across every package, ordered by Turbo |
| `pnpm dev:bot` / `dev:api` / `dev:dashboard` / `dev:landing` | Run one service |
| `pnpm --filter @split/bot commands:export` | Regenerate the command catalog used by the landing |

Enable the **Server Members** and **Message Content** privileged intents in the Discord developer portal.

## Project layout

```text
apps/
  bot/          discord.js bot
  api/          NestJS API
  dashboard/    React + Vite dashboard
  landing/      Next.js site (presentation, command explorer, one page per feature)
packages/
  core/         domain, use cases and infrastructure (DDD) + Prisma schema
  contracts/    Zod schemas and DTOs shared by the API and the dashboard
  config/       typed environment validation
  brand/        logo, icons and fonts
```

## Quality

- Strict TypeScript across the monorepo; a CI workflow per app plus CodeQL and Dependabot.
- Use cases are tested against fakes of their ports; the API has end-to-end tests over in-memory adapters.
- Conventional Commits enforced by a pre-commit hook that runs typecheck, lint, tests and build.

## Roadmap

- [ ] Scheduled and sticky messages
- [ ] Twitch and YouTube notifications
- [ ] Modmail
- [ ] Invite rewards
- [ ] Owner tool to delete a server's data on demand

Ideas and bug reports are welcome in the [issues](https://github.com/srfilif/split/issues).

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) first. For security issues see [SECURITY.md](SECURITY.md).

## Author

Built by **[SrFilif](https://www.srfilif.dev)** ([GitHub](https://github.com/SrFilif)). Released under the
[MIT License](LICENSE).
