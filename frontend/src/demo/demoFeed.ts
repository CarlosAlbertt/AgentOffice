import { sessionsOf, withSession } from '../domain/sessions'
import type { Activity, Agent, AgentStatus, Department } from '../types'

// Offline showcase: a trimmed copy of the backend catalogue plus a scripted event generator.
// Only used when the user turns demo mode on or the backend cannot be reached; the HUD says so.

type DemoAgent = [id: string, name: string, kind?: Agent['kind']]

// Mirrors V4__business_departments.sql.
const DEPARTMENTS: [string, string, string, string, DemoAgent[]][] = [
  ['dir', 'Dirección', '#6b4eff', 'Maestro', [['claude', 'Claude'], ['plan', 'Plan'], ['atlassian', 'Gestor de proyectos', 'MCP']]],
  ['dev', 'Programación', '#16924d', 'Tuerca', [
    ['general-purpose', 'Ingeniero'], ['explore', 'Explorador'], ['web-artifacts', 'Maquetador', 'SKILL'], ['skill-creator', 'Forjador', 'SKILL'],
    ['code-review', 'Revisor', 'SKILL'], ['security-review', 'Auditor', 'SKILL'], ['simplify', 'Refactorizador', 'SKILL'],
  ]],
  ['sis', 'Sistemas', '#0b8590', 'Auri', [
    ['update-config', 'Ajustes', 'SKILL'], ['statusline', 'Configurador'], ['claude-api', 'Experto API', 'SKILL'], ['loop', 'Programador', 'SKILL'],
    ['sentinel', 'Centinela', 'PLANNED'],
  ]],
  ['fin', 'Finanzas', '#d9a400', 'Cuenta', [['xlsx', 'Especialista Excel', 'SKILL'], ['dataviz', 'Analista visual', 'SKILL'], ['reports', 'Informador', 'PLANNED']]],
  ['mkt', 'Marketing', '#c92a7c', 'Chispa', [
    ['canvas', 'Diseñador', 'SKILL'], ['pptx', 'Especialista PowerPoint', 'SKILL'], ['deep-research', 'Investigador', 'SKILL'], ['web-fetch', 'Lector web'],
    ['artifacts', 'Publicador', 'MCP'],
  ]],
  ['leg', 'Legal', '#8a5a3c', 'Sello', [['docx', 'Especialista Word', 'SKILL'], ['pdf', 'Especialista PDF', 'SKILL'], ['contracts', 'Notario', 'PLANNED']]],
  ['ven', 'Ventas y clientes', '#f27420', 'Buzón', [['gmail', 'Cartero', 'MCP'], ['mail-drafter', 'Secretario de correo', 'PLANNED'], ['voice-desk', 'Recepcionista', 'PLANNED']]],
  ['rrhh', 'Recursos humanos', '#1f6feb', 'Pista', [['guide', 'Mentor'], ['docs', 'Redactor', 'SKILL'], ['doc-writer', 'Documentalista', 'PLANNED']]],
]

/** Who plausibly asks whom: the main conversation delegates, engineers reach for skills and connectors. */
const LINKS: [string, string, string][] = [
  ['claude', 'general-purpose', 'Subagente en marcha'],
  ['claude', 'explore', 'Buscando en el código'],
  ['claude', 'plan', 'Diseñando el plan'],
  ['claude', 'gmail', 'Gmail · create_draft'],
  ['claude', 'pdf', 'Usando la skill pdf'],
  ['general-purpose', 'xlsx', 'Usando la skill xlsx'],
  ['general-purpose', 'code-review', 'Usando la skill code-review'],
  ['general-purpose', 'claude-api', 'Usando la skill claude-api'],
  ['plan', 'atlassian', 'Atlassian · getJiraIssue'],
  ['explore', 'web-fetch', 'Leyendo docs.spring.io'],
  ['deep-research', 'web-fetch', 'Leyendo 5 fuentes'],
  ['dataviz', 'xlsx', 'Usando la skill xlsx'],
  ['docs', 'docx', 'Usando la skill docx'],
  ['canvas', 'artifacts', 'Publicando la maqueta'],
]

const TASKS: Record<string, string[]> = {
  claude: ['Ejecutando git', 'Leyendo App.tsx', 'Editando pom.xml', 'Pensando la respuesta'],
  plan: ['Diseñando el plan'],
  explore: ['Buscando en el código', 'Leyendo 12 ficheros'],
  'web-fetch': ['Leyendo docs.spring.io'],
  'deep-research': ['Comparando 5 fuentes'],
  'general-purpose': ['Ejecutando npm', 'Editando Office.tsx'],
  'web-artifacts': ['Maquetando la página'],
  'skill-creator': ['Escribiendo SKILL.md'],
  'code-review': ['Revisando el diff'],
  'security-review': ['Auditando dependencias'],
  simplify: ['Simplificando 3 funciones'],
  guide: ['Consultando la documentación'],
  'update-config': ['Editando settings.json'],
  gmail: ['Gmail · create_draft', 'Gmail · search_threads'],
  'claude-api': ['Consultando precios de modelos'],
  statusline: ['Editando la barra de estado'],
  canvas: ['Diseñando el cartel'],
  pptx: ['Montando 12 diapositivas'],
  artifacts: ['Publicando la página'],
  docx: ['Redactando el contrato'],
  dataviz: ['Dibujando la gráfica'],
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
    agents: agents.map(([agentId, agentName, kind = 'SUBAGENT']): Agent => {
      const planned = kind === 'PLANNED'
      return {
        id: agentId,
        name: agentName,
        handle: agentId,
        departmentId: id,
        kind,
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

/**
 * One scripted step: a random live agent changes state in one of the sessions. About one step in
 * four is one agent asking another for something, as the backend reports it. Exposed for tests.
 */
export function demoStep(departments: Department[], seq: number, random: () => number = Math.random): [Agent, Activity] | null {
  const live = departments.flatMap((d) => d.agents).filter((a) => a.kind !== 'PLANNED')
  if (live.length === 0) return null
  const [key, project] = pick(SESSIONS, random)
  if (random() < 0.25) {
    const [from, to, task] = pick(LINKS, random)
    const target = live.find((a) => a.id === to)
    if (target && live.some((a) => a.id === from)) {
      const at = new Date().toISOString()
      const agent = withSession(target, { key, project, status: 'WORKING', currentTask: task, statusChangedAt: at })
      return [agent, { id: seq, agentId: to, fromAgentId: from, project, hookEvent: 'PreToolUse', toolName: null, summary: task, status: 'WORKING', createdAt: at }]
    }
  }
  const target = pick(live, random)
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
