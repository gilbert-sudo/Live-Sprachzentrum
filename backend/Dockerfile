# Multi-architecture production Dockerfile (ARM64 Ampere A1 + AMD64 compatible for Oracle Cloud)
FROM node:20-slim

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=5001

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY . .
RUN mkdir -p /app/uploads

EXPOSE 5001

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1:5001/api/health || exit 1

CMD ["node", "server.js"]
