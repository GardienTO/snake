FROM node:22-bookworm-slim
WORKDIR /snake
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
USER node
CMD ["sh", "-c", "node build/dbsync.mjs && exec node build/index.mjs"]
