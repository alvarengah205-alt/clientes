# Backend Node.js — PostgreSQL + Redis

API REST con autenticación JWT, sesiones en Redis y persistencia en PostgreSQL.

## Stack

- **Node.js + Express** — Framework HTTP
- **PostgreSQL** — Base de datos principal (usuarios, tokens, auditoría)
- **Redis** — Caché de sesiones, blacklist de tokens, rate limiting

## Estructura

```
src/
├── app.js                    # Inicio del servidor
├── config/
│   ├── database.js           # Pool de conexiones PostgreSQL
│   └── redis.js              # Cliente Redis con reconexión
├── db/
│   └── migrate.js            # Migraciones de esquema
├── models/
│   ├── user.model.js         # CRUD de usuarios (PostgreSQL)
│   └── refreshToken.model.js # Gestión de refresh tokens
├── controllers/
│   ├── auth.controller.js
│   └── user.controller.js
├── middleware/
│   ├── authenticate.js       # Valida JWT + sesión en Redis
│   ├── authorize.js          # Control de roles
│   ├── validators.js
│   └── errorHandler.js
├── routes/
│   ├── index.js
│   ├── auth.routes.js
│   └── user.routes.js
├── services/
│   ├── auth.service.js       # Login/logout con Redis + PG
│   ├── user.service.js       # CRUD con caché Redis
│   └── session.service.js    # Abstracción de Redis
└── utils/
    ├── logger.js
    ├── AppError.js
    └── response.js
```

## Inicio rápido

```bash
# 1. Levantar PostgreSQL + Redis con Docker
docker-compose up -d

# 2. Instalar dependencias
npm install

# 3. Configurar variables de entorno
cp .env.example .env

# 4. Iniciar servidor (aplica migraciones automáticamente)
npm run dev
```

## Endpoints

| Método | Ruta                    | Auth    | Descripción                    |
|--------|-------------------------|---------|--------------------------------|
| POST   | /api/auth/register      | —       | Registrar usuario              |
| POST   | /api/auth/login         | —       | Login → access + refresh token |
| POST   | /api/auth/logout        | Token   | Cerrar sesión actual           |
| POST   | /api/auth/logout-all    | Token   | Cerrar todas las sesiones      |
| POST   | /api/auth/refresh       | —       | Renovar access token           |
| GET    | /api/users              | Admin   | Listar usuarios (paginado)     |
| GET    | /api/users/:id          | Token   | Obtener usuario                |
| PUT    | /api/users/:id          | Token   | Actualizar usuario             |
| DELETE | /api/users/:id          | Admin   | Eliminar usuario               |
| GET    | /health                 | —       | Estado del servidor            |

## Flujo de sesiones

```
Login
  └─▶ PostgreSQL: guarda refresh_token (30 días)
  └─▶ Redis:      guarda sesión del access token (15 min)

Request autenticado
  └─▶ JWT verify → extrae jti
  └─▶ Redis: verifica que jti no esté en blacklist
  └─▶ OK → continúa

Logout
  └─▶ Redis: añade jti a blacklist
  └─▶ Redis: elimina sesión
  └─▶ PostgreSQL: marca refresh_token como revocado

Refresh
  └─▶ PostgreSQL: valida refresh_token
  └─▶ Emite nuevo access token + sesión en Redis
```
