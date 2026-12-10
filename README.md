# AgentOffice

Centro de mando 3D donde cada departamento de agentes de Claude Code tiene una mascota *mecha chibi* que muestra **en directo** qué está haciendo: trabajando, esperando tu visto bueno, con error o libre.

```
Claude Code ──hooks──▶ forward-event.mjs ──POST──▶ Spring Boot ──SSE──▶ React Three Fiber
                       (minimiza datos)            (PostgreSQL)          (oficina 3D)
```

- **Frontend:** React 19 + TypeScript + React Three Fiber 9 + drei + zustand (Vite).
- **Backend:** Spring Boot 4 (Java 21), PostgreSQL 17, Flyway, Server-Sent Events.
- **Integración:** hooks de Claude Code con un script Node que solo envía resúmenes seguros.

## Arranque rápido

### Opción A: todo con Docker

```powershell
Copy-Item .env.example .env    # rellena DB_PASSWORD y AGENT_OFFICE_HOOK_TOKEN
docker compose up --build
```

Abre http://localhost:8081.

### Opción B: desarrollo (IntelliJ + Vite)

```powershell
docker run -d --name agent-office-db -e POSTGRES_DB=agent_office -e POSTGRES_USER=agent_office -e POSTGRES_PASSWORD=agent_office -p 5432:5432 postgres:17-alpine
```

```powershell
cd backend; $env:AGENT_OFFICE_HOOK_TOKEN = "dev-token-cambialo"; ./mvnw spring-boot:run
```

```powershell
cd frontend; npm install; npm run dev
```

Abre http://localhost:5173. Sin backend puedes abrir http://localhost:5173/?demo para ver la oficina con **datos simulados** (se indica en la barra superior).

## Conectar Claude Code

1. Define el token en tu entorno de usuario (el mismo valor que `AGENT_OFFICE_HOOK_TOKEN` del backend):
   ```powershell
   [Environment]::SetEnvironmentVariable("AGENT_OFFICE_TOKEN", "<tu-token>", "User")
   ```
2. Copia el bloque `hooks` de [`hooks/claude-settings.example.json`](hooks/claude-settings.example.json) a `~/.claude/settings.json` (todos los proyectos) o a `.claude/settings.json` del proyecto, sustituyendo la ruta absoluta del script.
3. Reinicia Claude Code y trabaja: las mascotas reaccionan a cada herramienta, subagente, permiso y error.

Los hooks son `async`, tienen un timeout de 1,5 s y el script siempre sale con código 0, así que la oficina nunca bloquea ni ralentiza a Claude.

## Privacidad (qué se envía y qué no)

| Se envía | No se envía nunca |
|---|---|
| Tipo de evento, id de sesión, tipo de subagente, nombre de herramienta | Prompts, respuestas, contenido de ficheros |
| Programa de un comando (`git`, `npm`) | Argumentos de comandos, variables `VAR=valor` |
| Nombre base de un fichero (`App.tsx`) | Rutas completas |
| Origen de una URL (`https://docs.spring.io`) | Ruta, query y fragmento de la URL |
| Nombre del servidor MCP y de la herramienta | Argumentos MCP (destinatarios, cuerpos de correo…) |

El backend vuelve a sanear todo lo que recibe (defensa en profundidad), rechaza cuerpos de más de 16 KB, exige el token con comparación en tiempo constante y se niega a arrancar el endpoint si no hay token configurado (responde 503). Los eventos se purgan a los 7 días.

> [!NOTE]
> El nombre base de un fichero puede ser sensible (`.env`, `contrato-cliente.docx`). Se muestra porque es lo que hace útil la vista; si no lo quieres, quita `file_path` del forwarder.

## API

| Método | Ruta | Uso |
|---|---|---|
| `GET` | `/api/departments` | Catálogo agrupado por departamento con el estado de cada agente |
| `GET` | `/api/agents` | Lista plana de agentes |
| `GET` | `/api/activity?limit=50` | Últimos eventos (1–200) |
| `GET` | `/api/stream` | SSE: eventos `ready`, `agent` y `activity` |
| `POST` | `/api/hooks/claude-code` | Entrada de hooks; cabecera `X-Agent-Office-Token` |
| `GET` | `/actuator/health` | Salud |

## Variables de entorno (backend)

| Variable | Por defecto | Descripción |
|---|---|---|
| `DB_URL` | `jdbc:postgresql://localhost:5432/agent_office` | JDBC de PostgreSQL |
| `DB_USER` / `DB_PASSWORD` | `agent_office` | Credenciales |
| `AGENT_OFFICE_HOOK_TOKEN` | *(vacío → hooks desactivados)* | Secreto compartido con el forwarder |
| `AGENT_OFFICE_ALLOWED_ORIGINS` | `http://localhost:5173` | CORS de la API de lectura |

Ajustes adicionales en `application.properties`: `agent-office.stale-after` (30 min sin eventos → agente libre), `event-retention` (7 días), `max-stream-clients` (50).

## Tests

```powershell
cd backend; ./mvnw verify          # unitarios + integración con Testcontainers (requiere Docker)
cd frontend; npm test; npm run lint; npm run build
node --test hooks/forward-event.test.mjs
```

## Estructura

```
backend/   Spring Boot: catalog/, hooks/, activity/, stream/, config/ · migraciones Flyway
frontend/  Vite + R3F: scene/ (oficina y mascotas), ui/ (HUD), store/, api/, domain/, demo/
hooks/     forward-event.mjs + ejemplo de settings de Claude Code
docs/adr/  Decisiones de arquitectura
```

## Licencia

Pendiente de decidir.
