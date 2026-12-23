FROM --platform=$BUILDPLATFORM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
COPY server ./server
COPY proto ./proto
ENV NODE_ENV=production HOST=0.0.0.0 CHRONODB_GRPC_ADDR=chronodb:50051
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD nc -z 127.0.0.1 "${PORT:-3000}"
CMD ["node", "server/main.mjs"]
