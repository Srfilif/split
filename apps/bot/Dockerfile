# syntax=docker/dockerfile:1
# Imagen del bot (discord.js). Contexto: raíz del monorepo.
#   docker build -f apps/bot/Dockerfile -t split-bot .
FROM node:26-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH="${PNPM_HOME}:${PATH}"
RUN corepack enable && corepack prepare pnpm@10.18.0 --activate

FROM base AS build
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/bot/package.json apps/bot/package.json
COPY apps/dashboard/package.json apps/dashboard/package.json
COPY apps/landing/package.json apps/landing/package.json
COPY packages/brand/package.json packages/brand/package.json
COPY packages/config/package.json packages/config/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/core/package.json packages/core/package.json
COPY packages/eslint-config/package.json packages/eslint-config/package.json
COPY packages/tsconfig/package.json packages/tsconfig/package.json
RUN pnpm install --frozen-lockfile
COPY . .
# Solo genera el cliente Prisma (no conecta a la BD).
ENV DATABASE_URL=postgresql://user:pass@localhost:5432/db
RUN pnpm db:generate && pnpm exec turbo run build --filter=@split/bot

FROM base AS runtime
WORKDIR /app
ENV NODE_ENV=production
# Logs a stdout: el usuario node no puede escribir en la imagen.
ENV LOG_TO_FILE=false
COPY --from=build /app /app
USER node
CMD ["node", "apps/bot/dist/shard.js"]
