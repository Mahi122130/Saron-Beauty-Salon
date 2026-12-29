# The website for the server. See docs/deploy.md.
FROM node:24-alpine AS tools
# Also used by itself: it applies migrations, creates admins and runs the jobs.
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund
COPY . .
USER node

FROM tools AS build
USER root
RUN BUILD_STANDALONE=1 npm run build

FROM node:24-alpine AS app
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3100 HOSTNAME=0.0.0.0 UPLOAD_DIR=/data/uploads
# Everything belongs to root except the picture cache, so the website cannot change its own code.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
RUN mkdir -p /data/uploads .next/cache && chown -R node:node /data .next/cache
USER node
EXPOSE 3100
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --start-interval=2s CMD wget -qO /dev/null http://127.0.0.1:3100/api/health
CMD ["node", "server.js"]
