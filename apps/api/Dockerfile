# Build from the REPOSITORY ROOT (the workspace lockfile and the widget live there):
#
#   docker build -f apps/api/Dockerfile -t my-talqui-plugin .
#   docker run -p 9050:9050 --env-file apps/api/.env my-talqui-plugin
#
# The image holds the API and the widget build it serves under /widget/.
FROM node:24-alpine AS builder

# Skips the husky git hooks of the root `prepare` script.
ENV CI=true
WORKDIR /app

# pnpm at the version pinned by `packageManager` in package.json.
RUN corepack enable

COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter plugin/api --filter plugin/widget build
# Production dependencies of the API only, without workspace symlinks.
RUN pnpm --filter plugin/api deploy --prod --legacy /out

FROM node:24-alpine

ENV NODE_ENV=production
ENV PORT=9050

# Same layout as the repository: the API looks for the widget at ../widget/dist.
WORKDIR /app/apps/api

COPY --from=builder /out/node_modules ./node_modules
COPY --from=builder /out/package.json ./package.json
COPY --from=builder /app/apps/api/dist ./dist
COPY --from=builder /app/apps/api/public ./public
COPY --from=builder /app/apps/widget/dist ../widget/dist

EXPOSE 9050

CMD ["node", "--enable-source-maps", "./dist/index.js"]
