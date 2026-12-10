import type { Agent, AgentStatus } from '../types'

export const STATUS_LABEL: Record<AgentStatus, string> = {
  IDLE: 'Libre',
  WORKING: 'Trabajando',
  WAITING: 'Esperando aprobación',
  ERROR: 'Error',
  OFFLINE: 'Por construir',
}

export const STATUS_COLOR: Record<AgentStatus, string> = {
  IDLE: '#8b5cf6',
  WORKING: '#2563eb',
  WAITING: '#d97706',
  ERROR: '#dc2626',
  OFFLINE: '#6b7280',
}

// Waiting on a human beats everything: it is the only state that needs you.
const PRIORITY: AgentStatus[] = ['WAITING', 'ERROR', 'WORKING', 'IDLE', 'OFFLINE']

/** The status a department shows: its most urgent agent. Planned agents never count. */
export function departmentStatus(agents: Agent[]): AgentStatus {
  const live = agents.filter((a) => a.kind !== 'PLANNED')
  if (live.length === 0) return 'OFFLINE'
  for (const status of PRIORITY) {
    if (live.some((a) => a.status === status)) return status
  }
  return 'IDLE'
}

/** The agent whose task stands for the whole department (most urgent, most recent). */
export function leadAgent(agents: Agent[]): Agent | undefined {
  const status = departmentStatus(agents)
  return agents
    .filter((a) => a.kind !== 'PLANNED' && a.status === status)
    .sort((a, b) => b.statusChangedAt.localeCompare(a.statusChangedAt))[0]
}

export function countBusy(agents: Agent[]): number {
  return agents.filter((a) => a.status === 'WORKING' || a.status === 'WAITING' || a.status === 'ERROR').length
}

const RELATIVE = new Intl.RelativeTimeFormat('es', { numeric: 'auto', style: 'short' })

export function timeAgo(iso: string, now: number = Date.now()): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000)
  if (!Number.isFinite(seconds)) return ''
  const abs = Math.abs(seconds)
  if (abs < 45) return 'ahora'
  if (abs < 3600) return RELATIVE.format(Math.round(seconds / 60), 'minute')
  if (abs < 86400) return RELATIVE.format(Math.round(seconds / 3600), 'hour')
  return RELATIVE.format(Math.round(seconds / 86400), 'day')
}
