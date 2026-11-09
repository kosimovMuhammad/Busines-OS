# syntax=docker/dockerfile:1
# Business OS web (Next.js). Build from this folder:
#   docker build -t businessos-web --build-arg NEXT_PUBLIC_API_URL=http://localhost:8080 .
# NEXT_PUBLIC_* values are inlined into the browser bundle at BUILD time, so changing the API URL means rebuilding.

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    NEXT_OUTPUT=standalone
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_APP_NAME="Business OS"
ARG NEXT_PUBLIC_ENABLE_EXTRA_MODULES=false
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_APP_NAME=$NEXT_PUBLIC_APP_NAME \
    NEXT_PUBLIC_ENABLE_EXTRA_MODULES=$NEXT_PUBLIC_ENABLE_EXTRA_MODULES
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
# `output: "standalone"` emits a self-contained server.js with only the traced node_modules;
# static assets and public/ are copied next to it (see node_modules/next/dist/docs .../output.md).
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
    CMD node -e "fetch('http://127.0.0.1:3000/en/login').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
