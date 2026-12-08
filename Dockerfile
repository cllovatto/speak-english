# Multi-stage: build the bundle in one stage, ship a slim runtime in the other.
#
# The SQLite file lives on a volume at /data, so the answers and the audio outlive the
# container. HTTPS is the host's or a reverse proxy's job; a phone only lets a page use
# the microphone over HTTPS.

FROM docker.io/oven/bun:1.4.5-slim AS build
WORKDIR /app

# Manifests first, so a source-only change reuses the dependency layer.
COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile

COPY tsconfig.json config.toml ./
COPY scripts ./scripts
COPY src ./src
ENV NODE_ENV=production
RUN bun run build


FROM docker.io/oven/bun:1.4.5-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV SE_DB_PATH=/data/speak-english.sqlite

COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile --production

COPY tsconfig.json config.toml ./
COPY src ./src
COPY public ./public
COPY migrations ./migrations
COPY --from=build /app/dist ./dist

# The database directory belongs to the unprivileged user the server runs as.
RUN mkdir -p /data && chown bun:bun /data
VOLUME /data
USER bun

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD bun --eval "const r = await fetch('http://localhost:' + (Bun.env.PORT ?? 3000) + '/api/health'); process.exit(r.ok ? 0 : 1)"

CMD ["bun", "src/server/main.ts"]
