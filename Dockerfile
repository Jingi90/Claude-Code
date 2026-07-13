# syntax=docker/dockerfile:1

FROM node:22-slim AS deps
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json* ./
RUN npm install
COPY prisma ./prisma
RUN npx prisma generate

# ---------------------------------------------------------------- web (Next.js)
FROM node:22-slim AS web
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate && npm run build
EXPOSE 3000
# db push hält das Schema aktuell (für Produktion später auf "migrate deploy" umstellen)
CMD ["sh", "-c", "npx prisma db push --accept-data-loss && npm run start"]

# ---------------------------------------------------------------- worker (FFmpeg)
FROM node:22-slim AS worker
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends \
      openssl ffmpeg fontconfig fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
CMD ["npm", "run", "worker"]
