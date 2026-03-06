FROM node:22-alpine AS deps

WORKDIR /usr/src/api

COPY package*.json ./

RUN npm ci --omit=dev --ignore-scripts

FROM node:22-alpine AS runner

WORKDIR /usr/src/api

ENV NODE_ENV=production

COPY --from=deps /usr/src/api/node_modules ./node_modules
COPY . .

RUN addgroup -S nodegroup && adduser -S nodeuser -G nodegroup && chown -R nodeuser:nodegroup /usr/src/api

USER nodeuser

ENV PORT=4000
EXPOSE 4000

CMD ["node", "server.mjs"]

