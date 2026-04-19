FROM node:18-alpine AS builder

WORKDIR /app

# Copiar package files
COPY package*.json ./

# Instalar dependencias de producción y desarrollo
RUN npm ci

# Copiar código fuente
COPY . .

# ============================================
FROM node:18-alpine AS production

WORKDIR /app

# Instalar paquetes necesarios para producción
RUN apk add --no-cache dumb-init

# Crear usuario no root por seguridad
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Copiar dependencias desde builder
COPY --from=builder /app/node_modules ./node_modules

# Copiar código fuente
COPY --from=builder /app/src ./src
COPY --from=builder /app/sql ./sql
COPY --from=builder /app/package*.json ./

# Cambiar propietario al usuario no root
RUN chown -R nodejs:nodejs /app

# Cambiar a usuario no root
USER nodejs

# Exponer puerto
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health || exit 1

# Iniciar con dumb-init para manejo adecuado de señales
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "src/app.js"]
