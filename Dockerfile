FROM node:24-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./

RUN --mount=type=cache,target=/root/.npm npm ci --prefer-offline --maxsockets=5 --fetch-timeout=60000 --fetch-retries=1 --loglevel=verbose

COPY . .

RUN ./node_modules/.bin/prisma generate

RUN npm run build

FROM build AS production-deps

RUN --mount=type=cache,target=/root/.npm npm prune --omit=dev --ignore-scripts --offline --no-audit

FROM node:24-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production

COPY --from=build /app/package.json ./
COPY --from=production-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist

USER node

EXPOSE 3000

CMD ["node", "dist/main.js"]