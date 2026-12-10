// Mirrors the backend DTOs (dev.agentoffice.*Dto). Keep both sides in step.

export const AGENT_STATUSES = ['IDLE', 'WORKING', 'WAITING', 'ERROR', 'OFFLINE'] as const
export type AgentStatus = (typeof AGENT_STATUSES)[number]

export type AgentKind = 'SUBAGENT' | 'SKILL' | 'MCP' | 'PLANNED'

export interface Agent {
  id: string
  name: string
  handle: string
  departmentId: string
  kind: AgentKind
  status: AgentStatus
  currentTask: string | null
  statusChangedAt: string
}

export interface Department {
  id: string
  name: string
  color: string
  mascot: string
  agents: Agent[]
}

export interface Activity {
  id: number
  agentId: string
  hookEvent: string
  toolName: string | null
  summary: string | null
  status: AgentStatus
  createdAt: string
}

export type ConnectionState = 'connecting' | 'live' | 'reconnecting' | 'offline' | 'demo'
