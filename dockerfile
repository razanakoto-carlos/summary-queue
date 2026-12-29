FROM node:24-slim
# On copie pnpm depuis son image officielle
COPY --from=ghcr.io/pnpm/pnpm:12 /opt/pnpm /opt/pnpm
RUN ln -s /opt/pnpm/pnpm /usr/local/bin/pnpm
WORKDIR /app
# D'abord les listes d'ingrédients : Docker les garde en cache
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY server/package.json server/
COPY web/package.json web/
RUN pnpm install --frozen-lockfile
# Ensuite seulement le code, qui change souvent
COPY . .