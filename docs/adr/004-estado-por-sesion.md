# ADR 004 · Estado de agente por sesión de Claude Code

- **Estado:** aceptado · 2026-12-10

## Contexto
Cada agente tenía un único estado. Con dos ventanas de Claude Code abiertas, los eventos de una sobrescribían los de la otra: un `Stop` en la ventana B dejaba "libre" a un agente que seguía trabajando en la ventana A.

## Decisión
1. **Estado por (agente, sesión)** en la tabla `agent_session_state`; las sesiones viven en `claude_session` con el **nombre de la carpeta** del proyecto (nunca la ruta).
2. **Estado visible = agregado**: la sesión más urgente (`WAITING > ERROR > WORKING > IDLE`; empate → la más reciente). Mismo criterio que ya usaban los departamentos.
3. **Ciclo de vida**: `Stop` cierra solo el trabajo abierto de **su** sesión; `SessionEnd` borra la sesión (cascada); las sesiones sin eventos durante `session-retention` (12 h) se olvidan; el trabajo sin noticias durante `stale-after` (30 min) vuelve a libre.
4. **Concurrencia**: escrituras con `INSERT … ON CONFLICT` (JdbcClient) y un **orden de bloqueo único** para todos los escritores: fila de la sesión → filas de agente por id (`SELECT … FOR UPDATE`) → estados. Así los hooks asíncronos concurrentes esperan en vez de producir deadlocks.
5. **Privacidad**: el navegador recibe un `key` (hash SHA-256 truncado) en lugar del id de sesión. El forwarder envía `project = basename(cwd)` y se puede desactivar con `AGENT_OFFICE_HIDE_PROJECT=1`.

## Alternativas descartadas
- **Un agente por sesión en el catálogo** (`claude#sesión`): multiplica las filas del catálogo y rompe la idea de "un empleado por puesto".
- **Estado en memoria en el backend**: se pierde al reiniciar y no escala a varias instancias.
- **JPA `merge()` para los upserts**: no es atómico ante dos hooks simultáneos (dos INSERT → violación de PK).
- **Bloqueo optimista con reintentos**: más código y reintentos visibles en ráfagas de hooks; el bloqueo pesimista por agente es corto y suficiente para un solo usuario.

## Consecuencias
- Una consulta extra por agente afectado al recalcular el agregado (como mucho unos pocos por evento).
- El nombre de la carpeta puede identificar a un cliente: está documentado y es desactivable.
- `agent.status` y `agent.current_task` quedan como **caché del agregado**; la fuente de verdad es `agent_session_state`.
