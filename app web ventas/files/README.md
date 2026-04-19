# SaaS Gateway — Node.js + Traefik

Stack completo con API Gateway, autenticación JWT, PostgreSQL y Redis.

## Estructura del proyecto

```
saas-gateway/
├── docker-compose.yml       # Orquestación de todos los servicios
├── traefik.yml              # Configuración del API Gateway
├── letsencrypt/             # Certificados SSL (auto-generados)
└── app/
    ├── Dockerfile
    ├── package.json
    ├── .env.example
    └── src/
        ├── index.js         # Punto de entrada
        ├── db.js            # Conexión PostgreSQL
        ├── cache.js         # Conexión Redis
        ├── routes/
        │   ├── auth.js      # POST /auth/register, /auth/login
        │   └── api.js       # GET|POST|DELETE /api/...
        └── middleware/
            └── auth.js      # Validación JWT
```

## Pasos para levantar el proyecto

### 1. Clona y entra al proyecto
```bash
cd saas-gateway
```

### 2. Genera el hash de contraseña para el dashboard de Traefik
```bash
echo $(htpasswd -nB admin) | sed -e s/\\$/\\$\\$/g
```
Copia el resultado y reemplaza `REEMPLAZA_CON_TU_HASH` en `docker-compose.yml`.

### 3. Configura las variables de entorno
```bash
cp app/.env.example app/.env
```
Edita `app/.env` con tus valores reales. Genera el JWT_SECRET con:
```bash
openssl rand -hex 64
```

### 4. Ajusta los dominios
En `docker-compose.yml` y `traefik.yml`, reemplaza:
- `midominio.com` → tu dominio real
- `app.midominio.com` → tu subdominio de frontend
- `traefik.midominio.com` → subdominio para el dashboard
- `tu@email.com` → tu email (para Let's Encrypt)

### 5. Crea el archivo de certificados
```bash
touch letsencrypt/acme.json
chmod 600 letsencrypt/acme.json
```

### 6. Levanta todo
```bash
docker compose up -d
```

### 7. Verifica que todo esté corriendo
```bash
docker compose ps
docker compose logs -f
```

## Endpoints disponibles

| Método | Ruta              | Auth | Descripción              |
|--------|-------------------|------|--------------------------|
| GET    | /health           | No   | Estado del servidor      |
| POST   | /auth/register    | No   | Registrar usuario        |
| POST   | /auth/login       | No   | Iniciar sesión           |
| GET    | /api/users/me     | JWT  | Perfil del usuario       |
| GET    | /api/items        | JWT  | Listar items del usuario |
| POST   | /api/items        | JWT  | Crear un item            |
| DELETE | /api/items/:id    | JWT  | Eliminar un item         |

## Ejemplo de uso

### Registrar usuario
```bash
curl -X POST https://midominio.com/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"usuario@test.com","password":"123456","name":"Juan"}'
```

### Iniciar sesión
```bash
curl -X POST https://midominio.com/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"usuario@test.com","password":"123456"}'
```

### Llamar API protegida
```bash
curl https://midominio.com/api/users/me \
  -H "Authorization: Bearer TU_TOKEN_JWT"
```

## Notas de seguridad para producción

- Usa `bcrypt` para hashear contraseñas (el código actual es solo para demostración)
- Cambia las contraseñas de PostgreSQL en `docker-compose.yml`
- Genera un `JWT_SECRET` fuerte con `openssl rand -hex 64`
- Cierra el puerto 8080 (dashboard) en producción o protégelo con firewall
- Considera agregar `fail2ban` en el servidor host
