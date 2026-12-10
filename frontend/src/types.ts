// Mirrors the backend DTOs (dev.agentoffice.*Dto). Keep both sides in step.

export const AGENT_STATUSES = ['IDLE', 'WORKING', 'WAITING', 'ERROR', 'OFFLINE'] as const
export type AgentStatus = (typeof AGENT_STATUSES)[number]

export type AgentKind = 'SUBAGENT' | 'SKILL' | 'MCP' | 'PLANNED'

/** What an agent does in one Claude Code session (one terminal or IDE window). */
export interface AgentSession {
  /** Short hash of the session id: tells sessions apart without exposing the id. */
  key: string
  /** Project folder name, when the forwarder sent it. */
  project: string | null
  status: AgentStatus
  currentTask: string | null
  statusChangedAt: string
}

export interface Agent {
  id: string
  name: string
  handle: string
  departmentId: string
  kind: AgentKind
  status: AgentStatus
  currentTask: string | null
  statusChangedAt: string
  /** Most urgent first; status and currentTask above come from the first. Missing on older backends. */
  sessions?: AgentSession[]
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
  /** The agent that asked for this work (started the subagent, called the skill or connector). */
  fromAgentId?: string | null
  project?: string | null
  hookEvent: string
  toolName: string | null
  summary: string | null
  status: AgentStatus
  createdAt: string
}

export type ConnectionState = 'connecting' | 'live' | 'reconnecting' | 'offline' | 'demo'
