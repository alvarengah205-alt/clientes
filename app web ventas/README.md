# 🚀 App Ventas SaaS - API Backend

API RESTful para un sistema de ventas SaaS con autenticación JWT, pagos con Stripe, PostgreSQL y Redis.

## 📋 Características

- ✅ **Autenticación JWT** con refresh tokens
- ✅ **Autorización basada en roles** (user/admin)
- ✅ **Pagos únicos** con Stripe Payment Intents
- ✅ **Suscripciones recurrentes** con Stripe Subscriptions
- ✅ **Portal de facturación** para gestión de clientes
- ✅ **Webhooks de Stripe** para sincronización automática
- ✅ **Caché con Redis** para optimización
- ✅ **Base de datos PostgreSQL** con migraciones
- ✅ **Dockerizado** listo para producción
- ✅ **Logging estructurado** con Winston
- ✅ **Rate limiting** para protección contra abusos
- ✅ **Seguridad** con Helmet y CORS configurado

## 🏗️ Arquitectura

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│   Frontend  │────▶│  Node.js API │────▶│  PostgreSQL │
│  (React/Vue)│     │  (Express)   │     │  (Datos)    │
└─────────────┘     └──────────────┘     └─────────────┘
                           │
                           ▼
                    ┌──────────────┐
                    │    Redis     │
                    │   (Caché)    │
                    └──────────────┘
                           │
                           ▼
                    ┌──────────────┐
                    │   Stripe     │
                    │   (Pagos)    │
                    └──────────────┘
```

## 🚀 Inicio Rápido

### Prerrequisitos

- Node.js 18+
- PostgreSQL 15+
- Redis 7+
- Docker (opcional, para despliegue fácil)

### 1. Clonar y configurar

```bash
cd "app web ventas"

# Copiar variables de entorno
cp .env.example .env

# Editar .env con tus credenciales
nano .env
```

### 2. Configurar variables de entorno

Edita `.env` con tus credenciales:

```env
NODE_ENV=development
PORT=3000

# PostgreSQL
DB_HOST=localhost
DB_PORT=5432
DB_NAME=ventas_db
DB_USER=postgres
DB_PASSWORD=tu_password_seguro

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# JWT (generar con: openssl rand -hex 64)
JWT_SECRET=tu_secreto_muy_seguro_aqui
JWT_EXPIRES_IN=1h
REFRESH_TOKEN_EXPIRES_IN=7d

# Stripe
STRIPE_SECRET_KEY=sk_test_tu_clave_de_stripe
STRIPE_WEBHOOK_SECRET=whsec_tu_secreto_de_webhook

# CORS
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173
FRONTEND_URL=http://localhost:5173
```

### 3. Instalar dependencias

```bash
npm install
```

### 4. Inicializar base de datos

```bash
# Conectar a PostgreSQL y ejecutar migración
psql -U postgres -d ventas_db -f sql/001_initial_schema.sql
```

### 5. Iniciar servicios requeridos

```bash
# PostgreSQL y Redis deben estar corriendo
# O usar Docker Compose:
docker-compose up -d postgres redis
```

### 6. Iniciar la aplicación

```bash
# Desarrollo
npm run dev

# Producción
npm start
```

La API estará disponible en `http://localhost:3000`

## 🐳 Docker (Recomendado para Producción)

### Construir y levantar todos los servicios

```bash
docker-compose up -d --build
```

### Ver logs

```bash
docker-compose logs -f app
```

### Detener

```bash
docker-compose down
```

### Con Traefik (reverse proxy)

```bash
docker-compose --profile with-proxy up -d
```

## 📡 Endpoints de la API

### Autenticación

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| POST | `/api/auth/register` | Registrar nuevo usuario |
| POST | `/api/auth/login` | Iniciar sesión |
| POST | `/api/auth/refresh` | Refresh token |
| POST | `/api/auth/logout` | Cerrar sesión |
| POST | `/api/auth/change-password` | Cambiar contraseña |

### Usuarios

| Método | Endpoint | Descripción | Auth |
|--------|----------|-------------|------|
| GET | `/api/users/me` | Obtener perfil | ✅ |
| PUT | `/api/users/me` | Actualizar perfil | ✅ |
| DELETE | `/api/users/me` | Eliminar cuenta | ✅ |

### Pagos

| Método | Endpoint | Descripción | Auth |
|--------|----------|-------------|------|
| POST | `/api/payments/intent` | Crear PaymentIntent | ✅ |
| POST | `/api/payments/subscriptions` | Crear suscripción | ✅ |
| GET | `/api/payments/subscriptions/me` | Obtener suscripción | ✅ |
| DELETE | `/api/payments/subscriptions/me` | Cancelar suscripción | ✅ |
| PUT | `/api/payments/subscriptions/me/plan` | Cambiar plan | ✅ |
| GET | `/api/payments/portal` | Portal de facturación | ✅ |
| GET | `/api/payments/methods` | Métodos de pago | ✅ |
| POST | `/api/payments/webhook` | Webhook de Stripe | ❌ |

## 🔧 Comandos Disponibles

```bash
npm start          # Iniciar en producción
npm run dev        # Iniciar en desarrollo con auto-reload
npm test           # Ejecutar tests
npm run migrate    # Ejecutar migraciones de DB
```

## 📁 Estructura del Proyecto

```
app-ventas-saas/
├── src/
│   ├── app.js              # Punto de entrada principal
│   ├── config/
│   │   ├── database.js     # Configuración PostgreSQL
│   │   └── redis.js        # Configuración Redis
│   ├── controllers/        # Controladores (si se usan)
│   ├── middleware/
│   │   ├── authenticate.js # Middleware de autenticación JWT
│   │   ├── authorize.js    # Middleware de autorización por roles
│   │   ├── errorHandler.js # Manejador global de errores
│   │   └── validators.js   # Validadores de express-validator
│   ├── models/
│   │   ├── User.js         # Modelo de Usuario
│   │   ├── RefreshToken.js # Modelo de Refresh Token
│   │   ├── Subscription.js # Modelo de Suscripción
│   │   └── Payment.js      # Modelo de Pago
│   ├── routes/
│   │   ├── index.js        # Enrutador principal
│   │   ├── auth.routes.js  # Rutas de autenticación
│   │   ├── user.routes.js  # Rutas de usuario
│   │   └── payment.routes.js # Rutas de pagos
│   ├── services/
│   │   ├── auth.service.js # Lógica de autenticación
│   │   ├── user.service.js # Lógica de usuario
│   │   ├── payment.service.js # Lógica de pagos
│   │   └── stripe.js       # Cliente de Stripe
│   └── utils/
│       ├── AppError.js     # Clase de error personalizada
│       ├── logger.js       # Logger con Winston
│       └── response.js     # Utilidades de respuesta
├── sql/
│   └── 001_initial_schema.sql # Migración inicial
├── docker-compose.yml      # Orquestación Docker
├── Dockerfile              # Imagen Docker
├── .env.example            # Variables de entorno de ejemplo
├── .gitignore
└── package.json
```

## 🔒 Seguridad

- **Contraseñas**: Hasheadas con bcrypt (coste 12)
- **Tokens**: JWT con expiración configurable
- **Refresh Tokens**: Almacenados en DB con revocación
- **Rate Limiting**: 100 requests cada 15 minutos por IP
- **CORS**: Configurado para orígenes específicos
- **Helmet**: Headers de seguridad HTTP
- **SQL Injection**: Prevendido con queries parametrizadas

## 💳 Configuración de Stripe

### 1. Obtener claves de Stripe

1. Ve a [Stripe Dashboard](https://dashboard.stripe.com/)
2. Obtén tu `Secret Key` (sk_test_...)
3. Configura el webhook en Stripe Dashboard:
   - URL: `https://tudominio.com/api/payments/webhook`
   - Eventos: `payment_intent.*`, `invoice.*`, `customer.subscription.*`

### 2. Configurar Webhook Local (desarrollo)

```bash
stripe listen --forward-to localhost:3000/api/payments/webhook
```

## 📊 Health Check

```bash
curl http://localhost:3000/health
```

Respuesta exitosa:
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

## 🧪 Testing

```bash
npm test
```

## 📝 Licencia

MIT

## 👥 Soporte

Para issues o preguntas, abrir un issue en el repositorio.
