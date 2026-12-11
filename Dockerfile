# The docs server and its site in one image. Build: docker build -t docs-server .
# Run:   docker run -p 4000:4000 -v docs-data:/data docs-server
# First user: docker run --rm -it -v docs-data:/data docs-server add-user --users /data/users.json --email you@company.com --name "Your Name" --role editor
# The config is docker/server.config.json; mount your own over /app/docker/server.config.json to change it.
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages ./packages
COPY services ./services
COPY site ./site
COPY scripts ./scripts
COPY examples ./examples
COPY platform.config.js platform.server.config.js tsconfig.base.json ./
COPY docker ./docker
RUN npm ci --no-audit --no-fund \
 && npm run build -w @platform/contracts -w @platform/kernel -w @platform/theme -w @platform/viewers -w @platform/auth -w @platform/content -w @platform/server
ENV NODE_ENV=production
EXPOSE 4000
VOLUME ["/data"]
ENTRYPOINT ["node", "services/server/dist/bin.js"]
CMD ["start", "--config", "docker/server.config.json"]
