# syntax=docker/dockerfile:1
# Imagen del dashboard (Vite + nginx). Contexto: raíz del monorepo.
#   docker build -f apps/dashboard/Dockerfile -t split-dashboard .
FROM node:24-slim AS base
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
# Vacío = mismo origen (/api se sirve desde el propio nginx, ver nginx.conf).
ARG VITE_API_URL=""
ENV DATABASE_URL=postgresql://user:pass@localhost:5432/db
RUN pnpm db:generate && pnpm exec turbo run build --filter=@split/dashboard

FROM nginx:alpine AS runtime
COPY apps/dashboard/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/dashboard/dist /usr/share/nginx/html
EXPOSE 80
