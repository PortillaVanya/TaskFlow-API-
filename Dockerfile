FROM node:22-alpine

# Crear directorio de trabajo
WORKDIR /usr/src/app

# Instalar solo dependencias de produccion aprovechando cache de capas
COPY package*.json ./
RUN npm ci --omit=dev

# Copiar codigo fuente
COPY src ./src

# Seguridad en contenedores: ejecutar con usuario no-root
RUN chown -R node:node /usr/src/app
USER node

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1

CMD ["node", "src/server.js"]
