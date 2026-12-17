FROM node:24-bookworm-slim
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && mkdir -p /app/.redseal-data && chown -R node:node /app/.redseal-data
USER node
ENV NODE_ENV=production REDSEAL_DATA_DIR=/app/.redseal-data
EXPOSE 3000
CMD ["npm", "run", "start", "--", "--hostname", "0.0.0.0", "--port", "3000"]
