FROM node:26-bookworm-slim AS build
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/server/package.json packages/server/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN pnpm install --frozen-lockfile

COPY packages/shared packages/shared
COPY packages/server packages/server
RUN pnpm --filter server build

FROM node:26-bookworm-slim
ENV NODE_ENV=production
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
RUN apt-get update && apt-get install -y --no-install-recommends chromium ca-certificates fonts-liberation \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system app && useradd --system --gid app --create-home app
WORKDIR /app
COPY --from=build --chown=app:app /app/packages/server/dist ./dist
COPY --from=build --chown=app:app /app/packages/server/package.json ./package.json
COPY --from=build --chown=app:app /app/node_modules ./node_modules
RUN mkdir -p /data && chown app:app /data
ENV DATA_DIR=/data
EXPOSE 8787
VOLUME ["/data"]
USER app
CMD ["node", "dist/index.mjs"]
