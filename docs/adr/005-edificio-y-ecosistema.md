# ADR 005 · Edificio de oficinas y ecosistema de agentes (fase 1: visual)

- **Estado:** aceptado (fase 1) · propuesto (fase 2) · 2026-12-10

## Contexto
La oficina era una sala con una mascota por departamento. Se pide un **edificio entero** con departamentos de empresa, agentes que se mueven libremente, que «se conecten entre ellos» cuando uno necesita algo de otro y que aprendan con el tiempo.

Hay dos lecturas posibles de «conectarse»:
1. **Visual**: representar lo que *ya* hacen los agentes reales de Claude Code (Claude lanza un subagente, un subagente usa una skill o un conector).
2. **Real**: agentes LLM propios que se envían mensajes y deciden solos.

Se eligió **visual primero** (fase 1). La fase 2 (colaboración real con memoria) queda diseñada aquí, no implementada.

## Decisión (fase 1)
1. **Departamentos de empresa** (migración V4): Dirección, Programación, Sistemas, Finanzas, Marketing, Legal, Ventas y clientes, RR. HH. Los agentes conservan id, alias y estado; solo cambia `department_id`.
2. **Quién pide qué a quién** sale de hooks reales, sin inventar nada:
   - `SubagentStart` → lo pidió `claude` (la conversación principal).
   - `PreToolUse` de una *skill* o un *conector MCP* → lo pidió el agente que hace la llamada.
   - Herramientas propias (Read, Bash…) → nadie (es trabajo del propio agente).
   El backend guarda `agent_event.from_agent_id` (FK, `ON DELETE SET NULL`) y lo expone como `ActivityDto.fromAgentId`. Un solicitante desconocido se descarta: mejor sin flecha que con una flecha falsa.
3. **Plano puro y testeado** (`domain/building.ts`): salas a ambos lados de una **plaza central** (cafetería y ocio detrás, descanso y ping-pong delante) y un pasillo transversal. Las zonas comunes están en el centro porque es donde mira la cámara general: descansos y visitas ocurren a la vista, no bajo los paneles laterales.
4. **Navegación**: rejilla de 0,25 m + **A\*** (8 direcciones, sin cortar esquinas) + *string pulling* por línea de visión (`domain/nav.ts`).
5. **Simulación determinista** (`domain/simulation.ts`), máquina de estados por agente:
   - ocupado (trabajando / esperando / error) → a su mesa;
   - A pide algo a B → A camina a la mesa de B, hablan 5 s y A vuelve (enfriamiento de 20 s por pareja);
   - libre un rato → descanso en un sitio libre (cafetería, sofá, puf, recreativa, ping-pong) y vuelta.
   Recibe reloj y aleatoriedad inyectados: los tests la ejecutan paso a paso.
6. **Render barato**: el edificio estático se fusiona por material (`bakeStatic`); los agentes son *chibis ligeros* en ~13 `InstancedMesh` (todos los agentes en unos 13 draw calls). La simulación y la escritura de matrices viven en una clase fuera de React (`Crowd`); React solo monta mallas y las pocas etiquetas que importan (atención, visitas, departamento enfocado).

## Alternativas descartadas
- **Alas laterales para las zonas comunes**: quedaban debajo de los paneles del HUD en la vista general.
- **Un `Chibi` completo por agente** (≈80 mallas y una textura de cara cada uno): 30 agentes = miles de draw calls.
- **Motor de física / navmesh de terceros** (Recast, Rapier): dependencia pesada para un plano de rejilla que A\* resuelve en microsegundos.
- **Inferir interacciones en el frontend** a partir del orden de eventos: frágil; el backend ya tiene el contexto del hook.

## Fase 2 (propuesta): colaboración real y memoria revisada
Solo cuando la fase 1 esté validada. Escalera de complejidad: workflow con pasos fijos antes que agentes autónomos.

```mermaid
flowchart LR
  T[Tarea del usuario] --> O[Orquestador<br/>Spring AI]
  O -->|mensaje tipado| B[(agent_message<br/>PostgreSQL)]
  B --> W1[Trabajador Finanzas]
  B --> W2[Trabajador Legal]
  W1 & W2 -->|lección candidata| L[(lesson · pgvector<br/>estado PENDIENTE)]
  L -->|revisión humana| H{Apruebas?}
  H -->|sí| L2[(lesson APROBADA)]
  L2 -->|RAG top-k| O
```

- **Bus de mensajes** en PostgreSQL (`agent_message`: from, to, tipo, payload JSON validado, estado). Visualizable con las mismas visitas de la fase 1.
- **Memoria revisada**: cada lección (`lesson`: texto, embedding `vector(1024)`, agente, fuente, estado `PENDIENTE/APROBADA/RECHAZADA`) solo se usa en prompts cuando **tú la apruebas**. Así un agente no «aprende» una instrucción inyectada desde un correo o documento (OWASP LLM01/LLM04).
- **Human-in-the-loop**: cualquier acción hacia fuera (correo, contrato, pago) queda en borrador hasta aprobación.
- **Evals**: golden set por departamento; una lección se aprueba solo si no empeora el set.
- **Coste**: estimar tokens por tarea antes de activar; tope diario configurable.

## Consecuencias
- Las mascotas detalladas por departamento desaparecen de la escena (siguen como insignia en los paneles); su código queda en el historial de git.
- El plano se recalcula solo cuando cambian departamentos o agentes (clave `layoutKey`), no con cada estado.
- Rendimiento medido en SwiftShader (CPU, el peor caso) a 1440×860: alta 6,8 fps / media 9,4 / baja 22 con 30–43 draw calls, igual o mejor que la versión anterior. En GPU real debe ir sobrado (no medido aquí).
