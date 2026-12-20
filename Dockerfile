# OopsMath prelaunch: builds the static site and runs the API + static server.
FROM node:24-slim

WORKDIR /app
ENV NODE_ENV=development

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build && npm prune --omit=dev

ENV NODE_ENV=production \
    PORT=8787 \
    DATABASE_PATH=/app/.data/oopsmath.db \
    OUTBOX_DIR=/app/.data/outbox

RUN mkdir -p /app/.data && chown -R node:node /app/.data
USER node

VOLUME ["/app/.data"]
EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8787)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["npm", "start"]
