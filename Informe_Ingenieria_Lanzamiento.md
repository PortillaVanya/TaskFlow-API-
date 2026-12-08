# Informe Técnico: Ingeniería de Lanzamiento, Seguridad y Mantenimiento
## Unidad 5 — Metodología de Desarrollo

**Estudiante:** _[Completar con tu nombre]_  
**Fecha:** 6 de diciembre de 2026  
**Proyecto:** TaskFlow — API y Panel Demo Day (Ciclo de Vida, DevSecOps y Despliegue Blue-Green)

---

## 1. Objetivo e Introducción
El objetivo de esta unidad y del proyecto **TaskFlow** es **gestionar el ciclo de vida final del software, el despliegue automatizado y la evolución del sistema**, integrando cultura DevOps, seguridad continua (DevSecOps), estrategias modernas de lanzamiento sin tiempo de inactividad, mantenimiento, documentación "Just Enough" y marcos de escalado ágil.

---

## 2. Cultura DevOps y Automatización (Tema 1)

### 2.1 Cultura de Colaboración DevOps
DevOps une al equipo de desarrollo (**Dev**) con operaciones (**Ops**) y seguridad (**Sec**) bajo responsabilidad compartida:
- Trabajo mediante ramas y Pull Requests hacia `main`/`master` con validaciones automáticas antes de integrar cambios.
- Automatización repetible de pruebas, auditorías, construcción de contenedores y despliegue para eliminar errores manuales.

### 2.2 Contenedores con Docker
El archivo [`Dockerfile`](Dockerfile) empaqueta la aplicación de forma portable:
- Imagen base ligera **Node.js 22 Alpine** (`node:22-alpine`).
- Instalación determinista solo de dependencias de producción (`npm ci --omit=dev`).
- Ejecución con usuario sin privilegios (`USER node`).
- Sonda `HEALTHCHECK` consultando `/health`.

### 2.3 Pipelines de CI/CD (GitHub Actions)
Definido en [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) en 3 etapas encadenadas:
1. **`test-and-quality` (CI):** Instala dependencias (`npm ci`) y ejecuta `npm test` (`test/app.test.js`).
2. **`devsecops-audit` (DevSecOps):** Ejecuta `npm audit --audit-level=high`, escaneo local (`npm run security:secrets` con `scripts/secret-scan.js`) y **Gitleaks** sobre el historial Git.
3. **`build-and-scan-docker` (CD):** Construye la imagen Docker, la escanea con **Trivy** (`CRITICAL,HIGH`) y ejecuta una prueba de humo del contenedor con `secrets.API_KEY` validando `/health`.

---

## 3. Seguridad en el Ciclo de Vida — DevSecOps (Tema 2)

### 3.1 Seguridad por Diseño y OWASP Top 10
Implementado directamente en [`src/app.js`](src/app.js) y [`src/middleware/auth.js`](src/middleware/auth.js):

| Categoría OWASP Top 10 | Riesgo | Control aplicado en TaskFlow |
| :--- | :--- | :--- |
| **A01: Broken Access Control** | Operaciones de escritura sin autorización | Middleware `requireApiKey` en `POST`, `PATCH`, `DELETE` con comparación en tiempo constante (`crypto.timingSafeEqual`) y usuario `node` no-root en Docker. |
| **A02: Cryptographic Failures / Secretos** | Credenciales expuestas en código o repo | Secretos cargados desde `.env` (ignorado en `.gitignore`), plantilla `.env.example` y `secrets.API_KEY` en GitHub Actions. |
| **A03: Injection / XSS** | Inyección de etiquetas HTML y cargas abusivas | Sanitización de texto (`sanitizeText`), validación estricta de longitud/categorías y `express.json({ limit: '10kb' })`. |
| **A05: Security Misconfiguration** | Cabeceras HTTP inseguras o abuso de peticiones | `helmet` para cabeceras HTTP seguras y `express-rate-limit` (120 req/min). |
| **A06: Vulnerable and Outdated Components** | Librerías desactualizadas o vulnerables | Auditoría continua con `npm audit` y escaneo de imagen con **Trivy**. |
| **A09: Security Logging & Monitoring** | Falta de observabilidad en lanzamientos | Endpoints `/health` y `/version` para verificar estado, versión y slot activo. |

### 3.2 Análisis de Vulnerabilidades, Gestión de Secretos y Auditoría
- **Auditoría de dependencias:** `npm run security:audit` (`npm audit --audit-level=moderate`) verifica el árbol de dependencias sin vulnerabilidades reportadas (`0 vulnerabilities`).
- **Gestión y escaneo de secretos:** [`scripts/secret-scan.js`](scripts/secret-scan.js) verifica que no haya claves hardcodeadas en el código, complementado por **Gitleaks** en GitHub Actions.

---

## 4. Estrategias de Despliegue y Mantenimiento (Tema 3)

### 4.1 Métodos de Despliegue: Blue-Green, Canary y Rolling Updates

| Estrategia | Funcionamiento | Ventajas | Riesgos / Costo |
| :--- | :--- | :--- | :--- |
| **Blue-Green** | Dos entornos paralelos (`app-blue` v1.0.0 y `app-green` v2.0.0). Un proxy inverso (Nginx) conmuta el tráfico al validar salud. | Cambio sin caída (*Zero Downtime*) y *rollback* inmediato. | Requiere duplicar temporalmente la capacidad de servidores. |
| **Canary** | Un porcentaje pequeño del tráfico (ej. 5%–10%) se dirige a la nueva versión antes de escalar al 100%. | Reduce el impacto ante fallos reales en producción. | Requiere enrutamiento ponderado y métricas detalladas. |
| **Rolling Updates** | Actualiza las réplicas una por una esperando el `healthcheck` de cada nueva instancia. | Optimiza infraestructura sin duplicar recursos. | Coexistencia temporal de dos versiones activas. |

**Demostración práctica en el proyecto:** [`docker-compose.blue-green.yml`](docker-compose.blue-green.yml) levanta `app-blue` (puerto `3001`, v1.0.0), `app-green` (puerto `3002`, v2.0.0) y `taskflow-proxy` (Nginx en puerto `8081`). El script [`scripts/switch-deploy.ps1`](scripts/switch-deploy.ps1) alterna el tráfico entre `blue` y `green` recargando Nginx sin reiniciar el proxy (*Zero Downtime*).

### 4.2 Tipos de Mantenimiento y Gestión de la Deuda Técnica
TaskFlow clasifica incluso las tareas del sistema por tipo de mantenimiento:
1. **Preventivo:** Endpoint `/health`, pruebas automatizadas en [`test/app.test.js`](test/app.test.js), `HEALTHCHECK` en Docker y auditorías `npm audit` / Trivy.
2. **Correctivo:** Corrección de defectos funcionales o de validación (ej. rechazo de títulos menores a 3 caracteres o manejo de IDs inexistentes `404`).
3. **Adaptativo:** Actualización de runtime a Node.js 22 LTS y parametrización con variables de entorno para ejecutarse en contenedores y distintos puertos.
4. **Perfectivo:** Separación modular (`src/app.js`, `src/server.js`, `src/openapi.js`, `src/middleware/auth.js`), `helmet` y `rate-limit`.

**Gestión de la Deuda Técnica:** Se identifica y registra como tareas priorizables en el backlog (categorías `correctivo` / `perfectivo` / `adaptativo`), se asigna capacidad en cada sprint para refactorizar y actualizar dependencias, y se protege con pruebas de regresión (`npm test`).

---

## 5. Documentación Técnica y Gestión de Proyectos (Tema 4)

### 5.1 Documentación "Just Enough": API Docs (Swagger / OpenAPI)
- Especificación **OpenAPI 3.0.3** en [`src/openapi.js`](src/openapi.js) servida de forma interactiva en `/api-docs` mediante `swagger-ui-express`.
- Guía rápida de operación en [`README.md`](README.md).

### 5.2 Herramientas de Gestión (Jira y Azure DevOps)
- **Jira / Azure DevOps:** Permiten gestionar tableros Scrum/Kanban (épicas, historias de usuario, criterios de aceptación y deuda técnica) y mantener trazabilidad completa conectando tickets/issues con ramas, Pull Requests y ejecuciones de CI/CD.

### 5.3 Contratos Ágiles y Métricas de Éxito
- **Contratos Ágiles:** Frente al contrato tradicional rígido (alcance, costo y tiempo fijos), los contratos ágiles equilibran flexibilidad y control financiero mediante *Tiempo y Materiales con tope*, *Precio Fijo por Sprint* o *Money for Nothing / Change for Free* (repriorización sin penalización o cierre anticipado cuando se logra el valor).
- **Satisfacción del Cliente vs. Valor Entregado:**
  - *Satisfacción del Cliente (CSAT, NPS):* mide la percepción y experiencia del usuario/cliente.
  - *Valor Entregado (ROI, adopción de funcionalidades, métricas DORA como Lead Time y Deployment Frequency):* mide el impacto real en el negocio y la capacidad de entrega estable. El éxito requiere equilibrar ambos, evitando entregar solo volumen de código (*output*) sin impacto (*outcome*).

---

## 6. Escalado Ágil y Cierre del Curso (Tema 5)

### 6.1 Marcos de Escalado Ágil: SAFe y LeSS
- **SAFe (Scaled Agile Framework):** Orientado a grandes organizaciones con múltiples niveles (Equipo, Programa/ART, Solución y Portafolio), sincronizados mediante *Agile Release Trains* y *PI Planning*.
- **LeSS (Large-Scale Scrum):** Extiende Scrum a múltiples equipos (hasta ~8 en su versión básica) conservando un único *Product Owner*, un único *Product Backlog* y sprints compartidos para minimizar complejidad organizacional.

### 6.2 Desafíos de la Transformación Ágil
1. **Resistencia cultural y silos** entre desarrollo, QA, seguridad y operaciones.
2. **Liderazgo tradicional jerárquico** enfocado en control de planes en lugar de entrega de valor iterativa.
3. **Falta de automatización** (sin CI/CD ni pruebas automatizadas no es posible sostener entregas frecuentes).
4. **Deuda técnica acumulada** que ralentiza los ciclos de lanzamiento.

### 6.3 Evaluación Final — "Demo Day"
TaskFlow reúne todos los entregables del *Demo Day*:
- Producto funcionando en vivo (`/` panel web, `/api/tasks`, `/health`, `/version`).
- Documentación OpenAPI interactiva (`/api-docs`) y técnica ([`README.md`](README.md) + este informe).
- Pruebas automatizadas (`npm test` con 6/6 casos aprobados, incluyendo validaciones OWASP).
- Seguridad DevSecOps (`npm run security:audit`, `npm run security:secrets`, Gitleaks, Trivy).
- Despliegue automatizado con Docker y estrategia **Blue-Green** sin caídas (`docker-compose.blue-green.yml` + `scripts/switch-deploy.ps1`).
