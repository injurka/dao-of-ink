FROM oven/bun:1-slim AS builder

WORKDIR /app

# Copy workspace manifests first for dependency layer caching
COPY package.json bun.lock bunfig.toml turbo.json ./
COPY packages/data/package.json packages/data/
COPY packages/domain/package.json packages/domain/
COPY packages/infrastructure/package.json packages/infrastructure/
COPY tools/css/package.json tools/css/
COPY apps/client/package.json apps/client/
COPY apps/desktop/package.json apps/desktop/
COPY apps/native/package.json apps/native/
COPY apps/progression-viewer/package.json apps/progression-viewer/

RUN bun install --frozen-lockfile

# Copy sources required to build @dao-of-ink/client
COPY packages/data packages/data
COPY packages/domain packages/domain
COPY packages/infrastructure packages/infrastructure
COPY tools/css tools/css
COPY apps/client apps/client

RUN bun run build:client

FROM nginx:1-alpine AS runner

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/client/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
