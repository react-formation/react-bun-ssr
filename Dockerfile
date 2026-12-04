# syntax=docker/dockerfile:1.7

FROM oven/bun:1.3.14 AS builder
WORKDIR /app

COPY package.json bun.lock ./
COPY app/package.json ./app/package.json
COPY framework ./framework
COPY bin ./bin
RUN bun link && bun install --frozen-lockfile

COPY . .
RUN bun run docs:build

FROM oven/bun:1.3.14 AS runtime
LABEL org.opencontainers.image.source="https://github.com/react-formation/react-bun-ssr"
WORKDIR /app

COPY package.json bun.lock ./
COPY app/package.json ./app/package.json
COPY framework ./framework
COPY bin ./bin
RUN bun link && bun install --frozen-lockfile --production

# Runtime needs framework and app sources in addition to dist artifacts.
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/app ./app
COPY bin ./bin
COPY rbssr.config.ts ./rbssr.config.ts

RUN mkdir -p /app/.rbssr && chown bun:bun /app/.rbssr
USER bun
ENV NODE_ENV=production
EXPOSE 3000

CMD ["bun", "run", "docs:preview"]
