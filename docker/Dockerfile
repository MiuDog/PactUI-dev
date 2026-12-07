# syntax=docker/dockerfile:1
# PactUI server image: web UI + /api/v1 + /ws on port 7300, data in /data.
# Build from the repo root:  docker build -f docker/Dockerfile -t pactui:dev .

ARG NODE_IMAGE=node:24-bookworm-slim

############################ build ############################
FROM ${NODE_IMAGE} AS build
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    CI=true
# Toolchain for native modules (better-sqlite3 falls back to a source build when no prebuilt binary matches).
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
 && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /repo

# Fetch dependencies from the lockfile alone so this layer is cached across source changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm fetch

COPY . .
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm install --offline --frozen-lockfile

# Server bundle (bundles @pactui/protocol), then the web app if the package exists.
RUN pnpm --filter @pactui/server build
RUN if [ -f apps/web/package.json ]; then pnpm --filter @pactui/web build; else echo "apps/web not present; image will serve the API only"; fi \
 && mkdir -p apps/web/dist

# Standalone production node_modules for the server (no workspace links).
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm --filter @pactui/server deploy --prod --legacy /out/server \
 && cp -r apps/server/dist /out/server/dist \
 && cp -r apps/web/dist /out/web

############################ runtime ############################
FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production \
    PACTUI_PROFILE=solo \
    PACTUI_HOST=0.0.0.0 \
    PACTUI_PORT=7300 \
    PACTUI_DATA_DIR=/data \
    PACTUI_WEB_DIR=/app/web
WORKDIR /app/server
COPY --from=build --chown=node:node /out/server /app/server
COPY --from=build --chown=node:node /out/web /app/web
RUN mkdir -p /data && chown node:node /data
# Non-root (F-25 AC-5). The container listens on 0.0.0.0; compose publishes it on 127.0.0.1 only.
USER node
VOLUME ["/data"]
EXPOSE 7300
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PACTUI_PORT||7300)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "dist/main.js"]
