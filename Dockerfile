# 依赖层：只在 lockfile 变化时重装
FROM node:22-alpine AS deps
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --ignore-scripts

# 构建层
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
COPY --from=deps /app/node_modules ./node_modules
# TTS 资源单独一层：只依赖脚本和清单，业务代码变化不会让它失效（命中 Docker 缓存）
COPY scripts/fetch-tts-assets.mjs scripts/tts-assets.json ./scripts/
RUN node scripts/fetch-tts-assets.mjs
COPY . .
ENV NODE_ENV=production
RUN pnpm build

# 运行层：只带 Nitro 产物
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NITRO_PORT=3000 \
    NITRO_HOST=0.0.0.0
COPY --from=build /app/.output ./
RUN addgroup -S app && adduser -S app -G app && chown -R app:app /app
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=15s \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server/index.mjs"]
