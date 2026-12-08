# TaskFlow — Documentación Técnica (Demo Day)

Proyecto práctico para la unidad **Ingeniería de Lanzamiento, Seguridad y Mantenimiento**.

## 1. Arquitectura y Stack ("Just Enough")
- **Backend / Producto:** API REST en Node.js 22 + Express ([src/app.js](src/app.js), [src/server.js](src/server.js)) con panel web en `/` para demostración en vivo.
- **Documentación API:** Especificación OpenAPI 3.0 con Swagger UI en `/api-docs` ([src/openapi.js](src/openapi.js)).
- **Pruebas automatizadas:** Suite con `node --test` ([test/app.test.js](test/app.test.js)) validando salud, Swagger, reglas OWASP y flujo CRUD.
- **Seguridad (DevSecOps):**
  - Middleware de autenticación por `x-api-key` con comparación en tiempo constante ([src/middleware/auth.js](src/middleware/auth.js)).
  - Protección de cabeceras con `helmet`, límite de peticiones con `express-rate-limit` y sanitización de entrada.
  - Gestión de secretos mediante `.env` (ignorado en `.gitignore`), plantilla `.env.example` y **GitHub Secrets** en CI/CD.
  - Auditoría de dependencias (`npm audit`), escáner local de secretos ([scripts/secret-scan.js](scripts/secret-scan.js)), Gitleaks y Trivy en el pipeline.
- **Contenedores y CI/CD:** [Dockerfile](Dockerfile) con usuario no-root (`node`) y `HEALTHCHECK`; pipeline automatizado en [.github/workflows/ci-cd.yml](.github/workflows/ci-cd.yml).
- **Despliegue Blue-Green:** Entornos `app-blue` (v1.0.0) y `app-green` (v2.0.0) detrás de Nginx ([docker-compose.blue-green.yml](docker-compose.blue-green.yml)) con cambio sin caída mediante [scripts/switch-deploy.ps1](scripts/switch-deploy.ps1).

## 2. Variables de Entorno
Copia `.env.example` como `.env` (no subir `.env` al repositorio):
- `PORT`: Puerto HTTP de la aplicación (por defecto `3000`).
- `APP_VERSION`: Versión reportada por `/version` y `/health`.
- `DEPLOY_SLOT`: Entorno activo (`blue` o `green`).
- `API_KEY`: Secreto requerido en el header `x-api-key` para operaciones de escritura (`POST`, `PATCH`, `DELETE`).

## 3. Endpoints de la API
| Método | Ruta | Auth (`x-api-key`) | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | No | Panel web del Demo Day (muestra versión y entorno activo) |
| `GET` | `/api-docs` | No | Documentación interactiva Swagger / OpenAPI |
| `GET` | `/health` | No | Healthcheck del servicio/contenedor |
| `GET` | `/version` | No | Versión y slot activo (`blue` / `green`) |
| `GET` | `/api/tasks` | No | Listar tareas |
| `POST` | `/api/tasks` | Sí | Crear tarea (valida y sanitiza entrada) |
| `PATCH` | `/api/tasks/:id/complete` | Sí | Marcar tarea como completada |
| `DELETE` | `/api/tasks/:id` | Sí | Eliminar tarea |

## 4. Flujo del Pipeline CI/CD
```mermaid
flowchart LR
  A[git push a main] --> B[1. Pruebas Automatizadas: npm test]
  B --> C[2. DevSecOps: npm audit + Secret Scan + Gitleaks]
  C --> D[3. Docker Build + Trivy Scan + Smoke Test]
```

## 5. Comandos de Consola del Laboratorio

```powershell
# 1. Instalar dependencias y correr pruebas automatizadas
npm install
npm test

# 2. Seguridad DevSecOps en consola (auditoría de dependencias y secretos)
npm run security:audit
npm run security:secrets

# 3. Levantar aplicación local y abrir Swagger UI (http://localhost:3005/api-docs)
npm start

# 4. Construir y probar contenedor Docker individual
docker build -t taskflow:v1 .
docker run -d -p 8081:3000 --name taskflow-demo -e API_KEY=demo-secret-key-local taskflow:v1
curl.exe http://localhost:8081/health
docker rm -f taskflow-demo

# 5. Demostración de Despliegue Blue-Green (Zero Downtime) en http://localhost:8081
docker compose -f docker-compose.blue-green.yml up -d --build
.\scripts\switch-deploy.ps1 -Target green
.\scripts\switch-deploy.ps1 -Target blue
docker compose -f docker-compose.blue-green.yml down
```
