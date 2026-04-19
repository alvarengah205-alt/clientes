# 🚀 Guía de Despliegue a Producción

Esta guía te ayudará a desplegar la API de Ventas SaaS en un servidor de producción.

## 📋 Prerrequisitos

- Servidor con Docker y Docker Compose instalados
- Dominio configurado apuntando al servidor
- Certificados SSL (recomendado Let's Encrypt)
- Cuenta de Stripe en modo producción
- Variables de entorno seguras

## 🔧 Paso 1: Preparar el Servidor

### Instalar Docker y Docker Compose

```bash
# Actualizar paquetes
sudo apt update && sudo apt upgrade -y

# Instalar Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Instalar Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Verificar instalación
docker --version
docker-compose --version

# Agregar usuario al grupo docker
sudo usermod -aG docker $USER
```

## 🔐 Paso 2: Configurar Variables de Entorno Seguras

### Generar secretos seguros

```bash
# JWT Secret (64 caracteres hex)
JWT_SECRET=$(openssl rand -hex 64)
echo "JWT_SECRET=$JWT_SECRET"

# Contraseña PostgreSQL
DB_PASSWORD=$(openssl rand -base64 32 | tr -d '=+/' | cut -c1-32)
echo "DB_PASSWORD=$DB_PASSWORD"

# Stripe Webhook Secret (se obtiene después de configurar el webhook)
```

### Crear archivo .env.production

```bash
cd /opt/ventas-app
cp .env.example .env.production
nano .env.production
```

Contenido mínimo requerido:

```env
NODE_ENV=production
PORT=3000

# PostgreSQL
DB_HOST=postgres
DB_PORT=5432
DB_NAME=ventas_db
DB_USER=postgres
DB_PASSWORD=<contraseña_segura_generada>

# Redis
REDIS_HOST=redis
REDIS_PORT=6379

# JWT
JWT_SECRET=<secreto_de_64_caracteres>
JWT_EXPIRES_IN=1h
REFRESH_TOKEN_EXPIRES_IN=7d

# Stripe (claves de PRODUCCIÓN)
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...

# CORS (tu dominio real)
ALLOWED_ORIGINS=https://tudominio.com
FRONTEND_URL=https://tudominio.com

# Logging
LOG_LEVEL=warn
```

## 🏗️ Paso 3: Configurar Docker Compose para Producción

Crear `docker-compose.prod.yml`:

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    restart: always
    environment:
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_DB: ${DB_NAME}
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./sql:/docker-entrypoint-initdb.d:ro
    networks:
      - ventas_network
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USER} -d ${DB_NAME}"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    restart: always
    command: redis-server --appendonly yes
    volumes:
      - redis_data:/data
    networks:
      - ventas_network
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  app:
    build:
      context: .
      dockerfile: Dockerfile
    restart: always
    environment:
      NODE_ENV: production
      DB_HOST: postgres
      DB_PORT: 5432
      REDIS_HOST: redis
      REDIS_PORT: 6379
    env_file:
      - .env.production
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    networks:
      - ventas_network
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.ventas.rule=Host(`tudominio.com`)"
      - "traefik.http.routers.ventas.entrypoints=websecure"
      - "traefik.http.routers.ventas.tls.certresolver=letsencrypt"
      - "traefik.http.services.ventas.loadbalancer.server.port=3000"

  traefik:
    image: traefik:v2.10
    restart: always
    command:
      - "--api.insecure=false"
      - "--providers.docker=true"
      - "--providers.docker.exposedbydefault=false"
      - "--entrypoints.web.address=:80"
      - "--entrypoints.web.http.redirections.entryPoint.to=websecure"
      - "--entrypoints.web.http.redirections.entryPoint.scheme=https"
      - "--entrypoints.websecure.address=:443"
      - "--certificatesresolvers.letsencrypt.acme.tlschallenge=true"
      - "--certificatesresolvers.letsencrypt.acme.email=tu@email.com"
      - "--certificatesresolvers.letsencrypt.acme.storage=/letsencrypt/acme.json"
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro
      - letsencrypt:/letsencrypt
    networks:
      - ventas_network

volumes:
  postgres_data:
  redis_data:
  letsencrypt:

networks:
  ventas_network:
    driver: bridge
```

## 📦 Paso 4: Desplegar la Aplicación

### Clonar o copiar código al servidor

```bash
# En el servidor
mkdir -p /opt/ventas-app
cd /opt/ventas-app

# Copiar archivos (scp, git, rsync, etc.)
git clone <tu-repositorio> .
# O
scp -r * user@server:/opt/ventas-app/
```

### Construir y levantar servicios

```bash
cd /opt/ventas-app

# Construir imagen
docker-compose -f docker-compose.prod.yml build

# Iniciar servicios
docker-compose -f docker-compose.prod.yml up -d

# Ver logs
docker-compose -f docker-compose.prod.yml logs -f app
```

## 🔔 Paso 5: Configurar Webhook de Stripe

1. Ir a [Stripe Dashboard](https://dashboard.stripe.com/)
2. Navegar a Developers → Webhooks
3. Click en "Add endpoint"
4. URL: `https://tudominio.com/api/payments/webhook`
5. Eventos a escuchar:
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
6. Copiar el "Signing secret" generado
7. Actualizar `.env.production` con `STRIPE_WEBHOOK_SECRET`
8. Reiniciar aplicación: `docker-compose -f docker-compose.prod.yml restart app`

## 🔍 Paso 6: Verificar Despliegue

### Health check

```bash
curl https://tudominio.com/health
```

Respuesta esperada:
```json
{
  "status": "OK",
  "uptime": 123.456,
  "timestamp": "2024-01-01T00:00:00.000Z",
  "services": {
    "database": "connected",
    "redis": "connected"
  }
}
```

### Probar endpoints

```bash
# Registrar usuario
curl -X POST https://tudominio.com/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test123","name":"Test"}'

# Login
curl -X POST https://tudominio.com/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test123"}'
```

## 📊 Monitoreo y Logs

### Ver logs en tiempo real

```bash
docker-compose -f docker-compose.prod.yml logs -f app
```

### Estadísticas de contenedores

```bash
docker stats
```

### Backup de base de datos

```bash
# Script de backup
docker exec ventas_postgres pg_dump -U postgres ventas_db > backup_$(date +%Y%m%d_%H%M%S).sql

# Restaurar backup
cat backup.sql | docker exec -i ventas_postgres psql -U postgres ventas_db
```

## 🔄 Actualizaciones

### Deploy de nueva versión

```bash
cd /opt/ventas-app

# Actualizar código
git pull origin main

# Reconstruir y reiniciar
docker-compose -f docker-compose.prod.yml build
docker-compose -f docker-compose.prod.yml up -d

# Verificar
docker-compose -f docker-compose.prod.yml logs -f app
```

## 🛡️ Seguridad Adicional

### Firewall (UFW)

```bash
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw enable
```

### Fail2Ban

```bash
sudo apt install fail2ban -y
sudo systemctl enable fail2ban
sudo systemctl start fail2ban
```

### Actualizaciones automáticas de seguridad

```bash
sudo apt install unattended-upgrades -y
sudo dpkg-reconfigure --priority=low unattended-upgrades
```

## 📈 Escalamiento

### Aumentar réplicas de la app

```yaml
# En docker-compose.prod.yml
app:
  deploy:
    replicas: 3
    resources:
      limits:
        cpus: '0.5'
        memory: 512M
```

### Usar servicios gestionados

- **Base de datos**: AWS RDS, Google Cloud SQL, Azure Database
- **Redis**: AWS ElastiCache, Redis Cloud
- **Archivos estáticos**: AWS S3, Cloudflare R2

## 🆘 Troubleshooting

### La app no inicia

```bash
# Ver logs detallados
docker-compose -f docker-compose.prod.yml logs app

# Verificar variables de entorno
docker-compose -f docker-compose.prod.yml config

# Probar conexión a DB
docker exec -it ventas_postgres psql -U postgres -d ventas_db
```

### Errores de memoria

```bash
# Aumentar límite de memoria en Dockerfile
# O ajustar en docker-compose.yml
app:
  deploy:
    resources:
      limits:
        memory: 1G
```

### Problemas de conexión a Stripe

```bash
# Verificar conectividad saliente
docker exec ventas_app ping api.stripe.com

# Verificar claves en .env
docker-compose -f docker-compose.prod.yml config | grep STRIPE
```

## 📞 Soporte

Para issues críticos:
1. Revisar logs: `docker-compose logs -f`
2. Verificar salud: `curl https://tudominio.com/health`
3. Revisar métricas: `docker stats`
4. Contactar equipo de soporte

---

**¡Tu aplicación está ahora en producción! 🎉**
