import { sessionsOf, withSession } from '../domain/sessions'
import type { Activity, Agent, AgentStatus, Department } from '../types'

// Offline showcase: a trimmed copy of the backend catalogue plus a scripted event generator.
// Only used when the user turns demo mode on or the backend cannot be reached; the HUD says so.

const DEPARTMENTS: [string, string, string, string, [string, string][]][] = [
  ['orq', 'Orquestación', '#6b4eff', 'Maestro', [['claude', 'Claude'], ['plan', 'Plan']]],
  ['inv', 'Investigación', '#1f6feb', 'Pista', [['explore', 'Explorador'], ['web-fetch', 'Lector web'], ['deep-research', 'Investigador']]],
  ['ing', 'Ingeniería', '#16924d', 'Tuerca', [['general-purpose', 'Ingeniero'], ['web-artifacts', 'Maquetador'], ['skill-creator', 'Forjador']]],
  ['cal', 'Calidad y seguridad', '#d92d3a', 'Visto', [['code-review', 'Revisor'], ['security-review', 'Auditor'], ['simplify', 'Refactorizador']]],
  ['sop', 'Soporte y configuración', '#0b8590', 'Auri', [['guide', 'Mentor'], ['update-config', 'Configurador']]],
  ['com', 'Comunicación', '#c92a7c', 'Buzón', [['gmail', 'Cartero'], ['atlassian', 'Gestor de proyectos']]],
  ['doc', 'Documentos y diseño', '#f27420', 'Tinta', [['docs', 'Redactor'], ['pdf', 'PDF'], ['xlsx', 'Excel']]],
  ['aut', 'Automatización', '#e0b000', 'Cuerda', [['loop', 'Programador'], ['sentinel', 'Centinela']]],
]

const TASKS: Record<string, string[]> = {
  claude: ['Ejecutando git', 'Leyendo App.tsx', 'Editando pom.xml', 'Pensando la respuesta'],
  plan: ['Diseñando el plan'],
  explore: ['Buscando en el código', 'Leyendo 12 ficheros'],
  'web-fetch': ['Leyendo docs.spring.io'],
  'deep-research': ['Comparando 5 fuentes'],
  'general-purpose': ['Ejecutando npm', 'Editando Chibi.tsx'],
  'web-artifacts': ['Maquetando la página'],
  'skill-creator': ['Escribiendo SKILL.md'],
  'code-review': ['Revisando el diff'],
  'security-review': ['Auditando dependencias'],
  simplify: ['Simplificando 3 funciones'],
  guide: ['Consultando la documentación'],
  'update-config': ['Editando settings.json'],
  gmail: ['Gmail · create_draft', 'Gmail · search_threads'],
  atlassian: ['Atlassian · getJiraIssue'],
  docs: ['Escribiendo el informe'],
  pdf: ['Generando PDF'],
  xlsx: ['Calculando la hoja'],
  loop: ['Repitiendo cada 10 min'],
}

// Two Claude Code windows open at once, as with real per-session state.
const SESSIONS: [string, string][] = [
  ['5e551a01', 'tienda-api'],
  ['7c0ffee2', 'web-cliente'],
]

export function demoCatalog(now = new Date()): Department[] {
  const at = now.toISOString()
  return DEPARTMENTS.map(([id, name, color, mascot, agents]) => ({
    id,
    name,
    color,
    mascot,
    agents: agents.map(([agentId, agentName]): Agent => {
      const planned = agentId === 'sentinel'
      return {
        id: agentId,
        name: agentName,
        handle: agentId,
        departmentId: id,
        kind: planned ? 'PLANNED' : 'SUBAGENT',
        status: planned ? 'OFFLINE' : 'IDLE',
        currentTask: null,
        statusChangedAt: at,
        sessions: [],
      }
    }),
  }))
}

export interface DemoSink {
  applyAgent: (agent: Agent) => void
  pushActivity: (activity: Activity) => void
}

const pick = <T,>(items: T[], random: () => number): T => items[Math.floor(random() * items.length)]

/** One scripted step: a random live agent changes state in one of the sessions. Exposed for tests. */
export function demoStep(departments: Department[], seq: number, random: () => number = Math.random): [Agent, Activity] | null {
  const live = departments.flatMap((d) => d.agents).filter((a) => a.kind !== 'PLANNED')
  if (live.length === 0) return null
  const target = pick(live, random)
  const [key, project] = pick(SESSIONS, random)
  const current = sessionsOf(target).find((s) => s.key === key)?.status ?? 'IDLE'
  const roll = random()
  // Mostly work, sometimes a permission prompt or a failure, and agents rest in between.
  const status: AgentStatus =
    current === 'IDLE' ? (roll < 0.8 ? 'WORKING' : roll < 0.93 ? 'WAITING' : 'ERROR') : roll < 0.6 ? 'IDLE' : 'WORKING'
  const task =
    status === 'IDLE'
      ? 'Turno terminado'
      : status === 'WAITING'
        ? 'Pide permiso: Ejecutando git'
        : status === 'ERROR'
          ? 'Falló: Ejecutando npm'
          : pick(TASKS[target.id] ?? ['Trabajando'], random)
  const at = new Date().toISOString()
  const agent = withSession(target, { key, project, status, currentTask: task, statusChangedAt: at })
  const activity: Activity = {
    id: seq,
    agentId: target.id,
    project,
    hookEvent: status === 'WAITING' ? 'PermissionRequest' : status === 'ERROR' ? 'PostToolUseFailure' : status === 'IDLE' ? 'Stop' : 'PreToolUse',
    toolName: null,
    summary: task,
    status,
    createdAt: at,
  }
  return [agent, activity]
}

export function startDemo(sink: DemoSink, getDepartments: () => Department[], intervalMs = 1400): () => void {
  let seq = 1_000_000
  const timer = setInterval(() => {
    const step = demoStep(getDepartments(), ++seq)
    if (!step) return
    sink.applyAgent(step[0])
    sink.pushActivity(step[1])
  }, intervalMs)
  return () => clearInterval(timer)
}
