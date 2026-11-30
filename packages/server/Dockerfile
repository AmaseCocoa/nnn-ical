FROM node:26-bookworm-slim AS build
RUN npm install --global pnpm@12.4.1
ENV PUPPETEER_SKIP_DOWNLOAD=true
WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/server/package.json packages/server/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN pnpm install --frozen-lockfile

COPY packages/shared packages/shared
COPY packages/server packages/server
RUN pnpm --filter server build
RUN pnpm --filter server deploy --prod /out

FROM node:26-bookworm-slim AS chromium
RUN apt-get update && apt-get install -y --no-install-recommends chromium ca-certificates fonts-liberation socat \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system app && useradd --system --gid app --create-home app
USER app
CMD ["sh", "-c", "socat TCP-LISTEN:9222,reuseaddr,fork TCP:127.0.0.1:9223 & exec chromium --headless --no-sandbox --remote-debugging-port=9223 --user-data-dir=/tmp/chromium"]

FROM node:26-bookworm-slim AS server
ENV NODE_ENV=production
RUN groupadd --system app && useradd --system --gid app --create-home app
WORKDIR /app
COPY --from=build --chown=app:app /out/ ./
RUN mkdir -p /data && chown app:app /data
ENV DATA_DIR=/data
EXPOSE 8787
VOLUME ["/data"]
USER app
CMD ["node", "dist/index.mjs"]
