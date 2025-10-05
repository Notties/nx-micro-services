# ---------- BUILD STAGE ----------
FROM node:20-alpine AS build
WORKDIR /workspace

RUN corepack enable && corepack prepare pnpm@10.0.0 --activate

COPY package.json pnpm-workspace.yaml nx.json tsconfig.base.json ./
COPY .npmrc ./.npmrc

COPY libs ./libs
COPY apps/user ./apps/user

RUN pnpm install --frozen-lockfile || pnpm install

RUN pnpm nx run messaging:build && pnpm nx run user:build
RUN ls -R dist || true
RUN test -f dist/apps/user/src/main.js

# ---------- RUNTIME STAGE ----------
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate

COPY --from=build /workspace/package.json ./
COPY --from=build /workspace/node_modules ./node_modules

COPY --from=build /workspace/dist/apps/user ./dist/apps/user
COPY --from=build /workspace/dist/libs/messaging ./dist/libs/messaging
CMD ["node","dist/apps/user/src/main.js"]
