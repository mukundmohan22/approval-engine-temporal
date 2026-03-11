FROM node:22-bookworm-slim

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends postgresql-client ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package.json tsconfig.json ./
RUN npm install

COPY . .

RUN chmod +x /app/docker/entrypoint.sh

EXPOSE 4000

CMD ["/app/docker/entrypoint.sh"]
