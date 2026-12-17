# AgentOffice

Torre de oficinas en 3D, de varias plantas, donde los agentes de Claude Code trabajan **en directo**: cada uno tiene su mesa en un departamento de empresa (Dirección, Programación, Sistemas, Finanzas, Marketing, Legal, Ventas, RR. HH.), se sienta a trabajar cuando está ocupado, levanta la mano cuando espera tu visto bueno, se toma un café o juega al ping-pong cuando está libre, y **cruza el edificio hasta la mesa de otro agente** cuando le pide algo (un subagente, una skill, un conector). Con ciclo de día y noche según la hora de Madrid.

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

Añade `?perf` a la URL (por ejemplo `/?demo&perf`) para ver FPS, draw calls y triángulos en pantalla.

## Conectar Claude Code

### En Windows, con un comando

Con Docker Desktop arrancado, desde la raíz del repo:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup-windows.ps1
```

El script:
1. Comprueba Node y Docker.
2. Crea `.env` con secretos aleatorios (no los muestra).
3. Guarda el token en la variable de usuario `AGENT_OFFICE_TOKEN`.
4. Registra los hooks en `~/.claude/settings.json`: hace copia de seguridad y conserva tus hooks.
5. Levanta la oficina, envía un evento de prueba de extremo a extremo y abre http://localhost:8081.

Después reinicia Claude Code y las terminales. Se puede ejecutar las veces que haga falta.

- Sin Docker (backend desde IntelliJ): añade `-SkipDocker`.
- Deshacer: añade `-Uninstall`, que quita solo los hooks de AgentOffice y la variable.

### A mano (cualquier sistema)

1. Define `AGENT_OFFICE_TOKEN` en tu entorno con el mismo valor que `AGENT_OFFICE_HOOK_TOKEN` del backend.
2. Registra los hooks: `node hooks/install.mjs`. Con `--settings <ruta>` registras los hooks en el fichero de un proyecto; con `--dry-run` ves el resultado sin escribir; con `--uninstall` los quitas. Referencia: [`hooks/claude-settings.example.json`](hooks/claude-settings.example.json).
3. Reinicia Claude Code y trabaja: los agentes reaccionan a cada herramienta, subagente, permiso y error.

Los hooks son `async`, tienen un timeout de 1,5 s y el script siempre sale con código 0, así que la oficina nunca bloquea ni ralentiza a Claude.

## Privacidad (qué se envía y qué no)

| Se envía | No se envía nunca |
|---|---|
| Tipo de evento, id de sesión, tipo de subagente, nombre de herramienta | Prompts, respuestas, contenido de ficheros |
| Nombre de la carpeta del proyecto (`tienda-api`) | Ruta del directorio de trabajo |
| Programa de un comando (`git`, `npm`) | Argumentos de comandos, variables `VAR=valor` |
| Nombre base de un fichero (`App.tsx`) | Rutas completas |
| Origen de una URL (`https://docs.spring.io`) | Ruta, query y fragmento de la URL |
| Nombre del servidor MCP y de la herramienta | Argumentos MCP (destinatarios, cuerpos de correo…) |

El backend vuelve a sanear todo lo que recibe (defensa en profundidad), rechaza cuerpos de más de 16 KB, exige el token con comparación en tiempo constante y se niega a arrancar el endpoint si no hay token configurado (responde 503). Los eventos se purgan a los 7 días.

> [!NOTE]
> El nombre base de un fichero puede ser sensible (`.env`, `contrato-cliente.docx`). Se muestra porque es lo que hace útil la vista; si no lo quieres, quita `file_path` del forwarder.
> Lo mismo con el nombre de la carpeta del proyecto (puede nombrar a un cliente): para no enviarlo, define `AGENT_OFFICE_HIDE_PROJECT=1` junto a `AGENT_OFFICE_TOKEN`.

## Varias ventanas de Claude Code

Cada agente guarda **un estado por sesión** (ventana o terminal de Claude Code). Su personaje muestra la sesión más urgente (esperando aprobación > error > trabajando > libre) y el bocadillo indica cuántas ventanas tiene ocupadas (`Trabajando ×2`). Al acercarte a un departamento ves qué hace cada agente en cada proyecto. `Stop` solo libera los agentes de **su** sesión; al cerrar una sesión (`SessionEnd`) sus estados desaparecen. Detalle en [ADR 004](docs/adr/004-estado-por-sesion.md).

## El edificio y las conexiones entre agentes

- **Torre por plantas**:
  - **PB**: vestíbulo con recepción, cafetería y Ventas.
  - **Plantas de oficinas**: 3 departamentos y una zona común cada una (ocio, descanso, sala de juntas, gimnasio).
  - **Azotea**: terraza con tumbonas, huerto y pérgola.

  Con más departamentos crece hacia arriba sola. Los agentes cambian de planta en **ascensor**.
- **Navegación**:
  - selector de plantas abajo (o `↑` `↓`): ves una planta desde arriba, con las de encima ocultas;
  - clic en un departamento o en un agente para entrar en su sala;
  - `← →` para recorrer los departamentos;
  - `Esc` para volver a la torre.

  Detalle en [ADR 007](docs/adr/007-torre-de-oficinas-por-plantas.md).
- **Conexiones reales**: cuando Claude lanza un subagente o un agente usa una skill o un conector, el backend guarda quién lo pidió (`fromAgentId`). En 3D, un sobre vuela de una mesa a otra y el agente camina hasta la mesa del otro; en el panel aparece en «Conexiones recientes» y en el feed como `Ingeniero → Especialista Excel`.
- **Libres**: tras unos segundos sin trabajo se levantan a descansar en un sitio libre y vuelven solos; si les llega trabajo, regresan a su mesa.
- **Cada sala, con su estilo**: alfombra, papel pintado, muebles y hasta lo que llevan puesto sus agentes (corona en Dirección, cascos en Programación, casco de obra en Sistemas, visera en Finanzas, boina en Marketing, pajarita en Legal, auricular con micro en Ventas, flor en RR. HH.). Fuera, un jardín con farolas que se encienden de noche. Detalle en [ADR 006](docs/adr/006-estilo-acogedor-y-temas.md).
- **Alrededor**: un barrio madrileño en 3D (balcones, toldos, depósitos en las azoteas) cuyas ventanas se encienden de noche, nubes que se mueven, sierra al fondo, tráfico por la calle y jardineras en cada planta. En calidad **alta** se añade oclusión ambiental (sombra suave en esquinas y bajo los muebles). Detalle en [ADR 008](docs/adr/008-detalle-visual-ao-y-ciudad.md).
- Detalle y plan de la fase 2 (colaboración real entre agentes LLM con memoria que tú apruebas) en [ADR 005](docs/adr/005-edificio-y-ecosistema.md).

## API

| Método | Ruta | Uso |
|---|---|---|
| `GET` | `/api/departments` | Catálogo agrupado por departamento con el estado de cada agente y sus `sessions` |
| `GET` | `/api/agents` | Lista plana de agentes |
| `GET` | `/api/activity?limit=50` | Últimos eventos (1–200), con el `project` y, si otro agente lo pidió, `fromAgentId` |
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
| `AGENT_OFFICE_STALE_AFTER` | `30m` | Trabajo o error sin eventos durante este tiempo → libre |
| `AGENT_OFFICE_SESSION_RETENTION` | `12h` | Sesión sin eventos durante este tiempo → se olvida (terminal cerrada sin `SessionEnd`) |
| `AGENT_OFFICE_EVENT_RETENTION` | `7d` | Antigüedad máxima del registro de actividad |

Ajuste adicional en `application.properties`: `max-stream-clients` (50).

## Tests

```powershell
cd backend; ./mvnw verify          # unitarios + integración con Testcontainers (requiere Docker)
cd frontend; npm test; npm run lint; npm run build
node --test hooks/*.test.mjs
```

## Estructura

```
backend/   Spring Boot: catalog/, hooks/, activity/, stream/, config/ · migraciones Flyway
frontend/  Vite + R3F: domain/ (plano, A*, simulación), scene/ (edificio, agentes, cámara), ui/ (HUD), store/, api/, demo/
hooks/     forward-event.mjs + ejemplo de settings de Claude Code
docs/adr/  Decisiones de arquitectura
```

## Licencia

Pendiente de decidir.
