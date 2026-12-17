# syntax=docker/dockerfile:1
ARG NODE_VERSION=26

# ---------- Stage 1: install, generate Prisma client, compile ----------
FROM node:${NODE_VERSION}-bookworm-slim AS build
WORKDIR /app

# Prisma needs OpenSSL to talk to PostgreSQL.
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

COPY . .
# prisma.config.ts reads DATABASE_URL even for "generate": a dummy value is
# enough here, and it is NOT kept in the final image.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate \
    && npm run build

# ---------- Stage 2: the image that actually runs ----------
FROM node:${NODE_VERSION}-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# node_modules is kept whole (not pruned) because the same image also runs
# "prisma migrate deploy" and the seed, which need the Prisma CLI and tsx.
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/prisma ./prisma
COPY --from=build --chown=node:node /app/prisma.config.ts ./prisma.config.ts
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/docker ./docker

USER node
EXPOSE 4000
CMD ["node", "dist/main"]