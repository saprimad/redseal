FROM node:24-bookworm-slim
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# The DEMO updater intentionally creates worktrees with umask 077.
# COPY can preserve owner-only source permissions; build and run as node
# with explicit ownership rather than widening host or runtime permissions.
RUN chown node:node /app
USER node
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci
COPY --chown=node:node . .
RUN npm run build && mkdir -p /app/.redseal-data \
    && node -e "const fs=require('node:fs'); fs.accessSync('/app/package.json',fs.constants.R_OK); fs.accessSync('/app/.next/BUILD_ID',fs.constants.R_OK); fs.accessSync('/app/.redseal-data',fs.constants.W_OK)"
ENV NODE_ENV=production REDSEAL_DATA_DIR=/app/.redseal-data
EXPOSE 3000
CMD ["npm", "run", "start", "--", "--hostname", "0.0.0.0", "--port", "3000"]
