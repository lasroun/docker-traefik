FROM node:22-alpine AS deps

WORKDIR /usr/src/dashboard

COPY package*.json ./

RUN npm ci --omit=dev --ignore-scripts

FROM node:22-alpine AS builder

WORKDIR /usr/src/dashboard

COPY --from=deps /usr/src/dashboard/node_modules ./node_modules
COPY . .

RUN npm run build

FROM node:22-alpine AS runner

WORKDIR /usr/src/dashboard

ENV NODE_ENV=production
ENV PORT=3000

COPY --from=builder /usr/src/dashboard/.next/standalone ./
COPY --from=builder /usr/src/dashboard/.next/static ./.next/static
COPY --from=builder /usr/src/dashboard/public ./public

RUN addgroup -S nodegroup && adduser -S nodeuser -G nodegroup && chown -R nodeuser:nodegroup /usr/src/dashboard

USER nodeuser

EXPOSE 3000

CMD ["node", "server.js"]

