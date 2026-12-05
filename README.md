# Pipeline DevOps: Lista de Tareas

**Práctica Final: Diseño e Implementación de Pipeline DevOps (15 pts)**
Electiva 1: Introducción a DevOps, ITLA
Autor: Wandel De Jesus (matrícula 2025-2056), Tecnólogo en Desarrollo de Software
Profesor: Michael Grullon Polanco

Aplicación web de lista de tareas con un pipeline DevOps completo: control de versiones, integración continua, pruebas automatizadas, análisis estático, contenedores, publicación de imagen en `ghcr.io`, despliegue del frontend y monitoreo con métricas, logs centralizados y alertas.

- Repositorio: https://github.com/SrDejesus26/proyecto-final-devops-DeJesus
- Imagen Docker: `ghcr.io/srdejesus26/proyecto-final-devops-dejesus:latest`
- Frontend estático (GitHub Pages): https://srdejesus26.github.io/proyecto-final-devops-DeJesus/

---

## 1. Arquitectura

```mermaid
flowchart LR
    Dev[Desarrollador] -->|git push| GH[GitHub]
    GH --> CI[GitHub Actions]
    CI -->|lint + pruebas| T[Build y pruebas]
    T --> D[Imagen Docker]
    D -->|push| GHCR[(ghcr.io)]
    T --> P[GitHub Pages]
    GHCR -->|docker compose pull| APP[App Node/Express + SQLite]
    APP -->|/metrics/prom| PROM[Prometheus]
    APP -->|logs JSON| PT[Promtail] --> LOKI[Loki]
    PROM --> GRA[Grafana]
    LOKI --> GRA
    PROM -->|reglas| AL[Alertas]
```

### Tecnologías

| Capa | Herramienta |
|---|---|
| Frontend | HTML, CSS y JavaScript (`public/index.html`) |
| Backend | Node.js 22 + Express |
| Base de datos | SQLite (`better-sqlite3`) |
| Pruebas | Jest + Supertest |
| Análisis estático | ESLint 9 |
| Contenedores | Docker, Docker Compose |
| CI/CD | GitHub Actions |
| Registro de imágenes | GitHub Container Registry (ghcr.io) |
| Monitoreo | Prometheus, Grafana, Loki, Promtail |

### Estructura del proyecto

```
.
├── .github/workflows/ci.yml     # Pipeline CI/CD
├── monitoring/
│   ├── prometheus.yml           # Configuración de scrape
│   ├── alerts.yml               # Reglas de alertas
│   ├── promtail.yml             # Recolección de logs de Docker
│   └── grafana-datasources.yml  # Fuentes de datos de Grafana
├── public/index.html            # Frontend
├── src/
│   ├── app.js                   # API, métricas y logs
│   ├── db.js                    # Capa de datos SQLite
│   ├── validar.js               # Validación de entradas
│   └── server.js                # Arranque del servidor
├── tests/                       # Pruebas unitarias e integración
├── Dockerfile
├── docker-compose.yml           # App + stack de monitoreo
└── eslint.config.js
```

### API

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/tareas` | Lista las tareas |
| POST | `/api/tareas` | Crea una tarea (`{"titulo": "..."}`) |
| PATCH | `/api/tareas/:id` | Alterna completada/pendiente |
| DELETE | `/api/tareas/:id` | Elimina una tarea |
| GET | `/health` | Estado de la app y la BD |
| GET | `/metrics` | Métricas en JSON |
| GET | `/metrics/prom` | Métricas en formato Prometheus |

---

## 2. Guía de instalación

### Requisitos

- Node.js 22 o superior (requerido por `better-sqlite3` 13)
- Git
- Docker Desktop (para contenedores y monitoreo)

### Ejecución local (sin Docker)

```bash
git clone https://github.com/SrDejesus26/proyecto-final-devops-DeJesus.git
cd proyecto-final-devops-DeJesus
npm ci
npm test
npm start
```

La app queda en http://localhost:3000 y guarda los datos en `./data/tareas.db`.

### Ejecución con Docker

```bash
docker build -t tareas-devops .
docker run -p 3000:3000 -v datos:/data tareas-devops
```

El volumen `datos` conserva las tareas aunque se detenga o se elimine el contenedor.

### Stack completo con monitoreo (imagen publicada en ghcr.io)

```bash
docker compose up -d
docker compose ps
```

| Servicio | URL |
|---|---|
| App | http://localhost:3000 |
| Prometheus | http://localhost:9090 |
| Grafana | http://localhost:3001 (usuario `admin`, clave `admin`) |
| Loki | http://localhost:3100 |

> Nota: en `docker-compose.yml` la app lleva `ENABLE_FAIL=1`, que habilita la ruta `/api/falla` (genera un error 500 a propósito para demostrar las alertas). En un entorno real esa variable no se activaría.

---

## 3. Documentación del pipeline

El archivo `.github/workflows/ci.yml` se ejecuta en cada `push` y `pull request` hacia `main` y tiene tres jobs.

### Job 1: Build y pruebas

1. `actions/checkout` y `actions/setup-node` (Node 22, caché de npm).
2. `npm ci`: instalación reproducible a partir de `package-lock.json`.
3. `npm run lint`: análisis estático con ESLint.
4. `npm test`: Jest con cobertura. Falla si se incumple el umbral configurado (ramas 70 %, funciones 80 %, líneas 80 %, sentencias 80 %).
5. `npm audit`: auditoría de dependencias (informativa).
6. Se sube el reporte de cobertura como artefacto.

### Job 2: Imagen Docker (ghcr.io)

Depende del job 1.

1. Construye la imagen con Buildx.
2. **Smoke test:** levanta el contenedor y consulta `/health`; si no responde, el pipeline falla.
3. En los `push` a `main`, inicia sesión en `ghcr.io` con `GITHUB_TOKEN`.
4. Publica la imagen con dos etiquetas: `latest` y `sha-<commit>`.

### Job 3: Despliegue a GitHub Pages

Depende del job 1 y solo corre en `push` a `main`. Publica el frontend estático (`public/`). Como Pages solo sirve archivos estáticos, esa versión no tiene API; el backend se despliega con la imagen de ghcr.io.

### Protección de la rama

La rama `main` es la rama de despliegue: cada commit que pasa las pruebas genera una imagen nueva.

### Evidencia

![Historial del pipeline](docs/capturas/01-pipeline.png)
![Imagen publicada en ghcr.io](docs/capturas/02-ghcr.png)

---

## 4. Pruebas

```bash
npm test
```

| Tipo | Archivo | Qué cubre |
|---|---|---|
| Unitarias | `tests/validar.test.js` | Validación de títulos (vacío, longitud, recorte) |
| Integración | `tests/integracion.test.js` | Flujo crear, completar y borrar con HTTP + SQLite reales; 404; persistencia en archivo; formato de métricas |
| API | `tests/app.test.js` | Endpoints base, `/health`, `/metrics` |

Resultado actual: 3 suites y 13 pruebas pasando, con cobertura de aproximadamente 90 % en sentencias y 91 % en líneas.

**Análisis estático:** `npm run lint` (ESLint 9 con `eqeqeq` y `no-unused-vars`). El CI lo ejecuta en cada cambio.

---

## 5. Monitoreo

### Métricas

La app expone `/metrics/prom` con:

- `app_http_requests_total`: solicitudes totales
- `app_http_errors_total`: respuestas 5xx
- `app_tareas`: número de tareas guardadas
- `app_uptime_seconds`: tiempo activo

Prometheus las recolecta cada 10 segundos.

### Logs centralizados

La app escribe un log JSON por solicitud (`nivel`, `metodo`, `ruta`, `estado`, `ms`). Promtail lee los logs de los contenedores Docker y los envía a Loki; Grafana los consulta desde **Explore → Loki** filtrando por la etiqueta `container`.

### Alertas

Definidas en `monitoring/alerts.yml`:

| Alerta | Condición | Severidad |
|---|---|---|
| `AppCaida` | `up{job="app"} == 0` durante 30 s | critical |
| `ErroresDelServidor` | `increase(app_http_errors_total[1m]) > 0` | warning |

Se visualizan en http://localhost:9090/alerts.

### Evidencia

![Targets de Prometheus en UP](docs/capturas/03-prometheus-targets.png)
![Alerta ErroresDelServidor en FIRING](docs/capturas/04-alerta-errores.png)
![Alerta AppCaida en FIRING](docs/capturas/05-alerta-appcaida.png)
![Métricas en Grafana](docs/capturas/06-grafana-metricas.png)
![Logs en Grafana (Loki)](docs/capturas/07-grafana-logs.png)

---

## 6. Manual de operaciones

### Desplegar una versión nueva

Cada push a `main` que pasa el pipeline publica una imagen nueva. Para actualizar el entorno:

```bash
docker compose pull app
docker compose up -d app
```

### Rollback

Cada imagen tiene una etiqueta `sha-<commit>`. Para volver a una versión anterior, cambia la línea `image:` de la app en `docker-compose.yml`:

```yaml
image: ghcr.io/srdejesus26/proyecto-final-devops-dejesus:sha-XXXXXXX
```

y ejecuta `docker compose up -d app`. Las etiquetas disponibles se ven en la página del paquete en GitHub (Packages).

### Dónde mirar

| Qué | Dónde |
|---|---|
| Estado de los servicios | `docker compose ps` |
| Logs de la app | `docker compose logs app` o Grafana → Explore → Loki |
| Métricas | Grafana → Explore → Prometheus (`app_http_requests_total`) |
| Alertas | http://localhost:9090/alerts |
| Salud de la app | `curl http://localhost:3000/health` |

### Qué hacer si salta una alerta

**`AppCaida`**
1. `docker compose ps -a` para ver si el contenedor está detenido.
2. `docker compose logs app` para ver el motivo.
3. `docker compose up -d app` para reiniciarlo.
4. Si falla por puerto ocupado: `docker ps` e identificar el proceso o contenedor que usa el 3000.

**`ErroresDelServidor`**
1. En Grafana → Explore → Loki, filtra por `nivel":"error"` para ver el mensaje.
2. Identifica la ruta y el commit que lo introdujo.
3. Si es un cambio reciente, haz rollback a la etiqueta `sha-` anterior.

### Backup y restauración de la base de datos

```bash
# Backup
docker compose cp app:/data/tareas.db ./backup-tareas.db

# Restauración
docker compose cp ./backup-tareas.db app:/data/tareas.db
docker compose restart app
```

### Apagar el stack

```bash
docker compose down        # conserva el volumen de datos
docker compose down -v     # borra también los datos
```

---

## 7. Lecciones aprendidas y desafíos

| Desafío | Causa | Solución |
|---|---|---|
| El CI fallaba con `SIGSEGV` en las pruebas | `better-sqlite3` 13 exige Node 22 y el workflow usaba Node 20 | Se subió Node a 22 en el workflow, el Dockerfile y `engines` |
| El workflow dejó de ejecutarse | Error de indentación en el YAML | Se alinearon los pasos; GitHub lo reportó como "Invalid workflow file" |
| `EBUSY` en la prueba de persistencia (Windows) | La conexión SQLite seguía abierta al borrar el archivo | Se añadió `cerrar()` a la capa de datos y se cierra antes de `unlink` |
| El despliegue a Pages falló una vez | Retraso de GitHub al registrar el artefacto | Se reejecutó el job; el cambio de código no era la causa |
| `docker build` fallaba compilando SQLite | La imagen Alpine no traía Python ni herramientas de compilación | Se instalaron `python3 make g++` antes de `npm ci` |
| `port is already allocated` | Un contenedor de pruebas seguía usando el puerto 3000 | Se detuvo y eliminó con `docker stop` y `docker rm` |

**Aprendizajes principales**

- Los pipelines fallidos son parte del proceso: leer el log del paso que falla ahorra mucho tiempo.
- Fijar versiones (`package-lock.json`, Node 22, etiquetas `sha-`) hace los builds reproducibles.
- Las pruebas de integración contra la BD real detectaron problemas que las unitarias no ven.
- Un smoke test sobre el contenedor evita publicar imágenes que arrancan pero no responden.
- Con métricas, logs y alertas, un fallo se detecta y se diagnostica sin entrar al servidor.

---

## 8. Mejoras futuras

- Notificaciones de alertas por correo o Slack con Alertmanager.
- Despliegue automático a un servicio en la nube.
- Pruebas end-to-end con Selenium o Playwright.
- Análisis de seguridad de la imagen (Trivy) dentro del pipeline.