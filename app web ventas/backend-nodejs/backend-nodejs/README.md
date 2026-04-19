# Backend Node.js API

API REST con Node.js, Express, autenticación JWT y arquitectura en capas.

## Estructura

```
src/
├── app.js              # Punto de entrada
├── config/             # Configuración (DB, etc.)
├── controllers/        # Lógica HTTP (req/res)
├── middleware/         # Auth, validación, errores
├── models/             # Modelos de datos (ORM)
├── routes/             # Definición de endpoints
├── services/           # Lógica de negocio
└── utils/              # Logger, AppError, helpers
```

## Instalación

```bash
npm install
cp .env.example .env
# Edita .env con tus variables
npm run dev
```

## Endpoints

| Método | Ruta                  | Descripción           | Auth     |
|--------|-----------------------|-----------------------|----------|
| POST   | /api/auth/register    | Registrar usuario     | No       |
| POST   | /api/auth/login       | Iniciar sesión        | No       |
| POST   | /api/auth/logout      | Cerrar sesión         | No       |
| POST   | /api/auth/refresh     | Renovar token         | No       |
| GET    | /api/users            | Listar usuarios       | Admin    |
| GET    | /api/users/:id        | Obtener usuario       | Token    |
| PUT    | /api/users/:id        | Actualizar usuario    | Token    |
| DELETE | /api/users/:id        | Eliminar usuario      | Admin    |
| GET    | /health               | Estado del servidor   | No       |

## Scripts

```bash
npm run dev    # Desarrollo con hot-reload
npm start      # Producción
npm test       # Tests con cobertura
```
