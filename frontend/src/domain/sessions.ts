import type { Agent, AgentSession, AgentStatus } from '../types'

// Same rule as the backend's SessionAggregate: an agent shows its most urgent session.
const PRIORITY: AgentStatus[] = ['WAITING', 'ERROR', 'WORKING', 'IDLE', 'OFFLINE']
const BUSY: AgentStatus[] = ['WORKING', 'WAITING', 'ERROR']

export function sessionsOf(agent: Agent): AgentSession[] {
  return agent.sessions ?? []
}

/** Most urgent first; ties go to the most recent. Pure. */
export function sortSessions(sessions: AgentSession[]): AgentSession[] {
  return [...sessions].sort(
    (a, b) => PRIORITY.indexOf(a.status) - PRIORITY.indexOf(b.status) || b.statusChangedAt.localeCompare(a.statusChangedAt),
  )
}

/** Puts one session's new state into the agent and recomputes what the agent shows. Pure. */
export function withSession(agent: Agent, session: AgentSession): Agent {
  const sessions = sortSessions([...sessionsOf(agent).filter((s) => s.key !== session.key), session])
  const lead = sessions[0]
  return { ...agent, sessions, status: lead.status, currentTask: lead.currentTask, statusChangedAt: lead.statusChangedAt }
}

export function sessionLabel(session: AgentSession): string {
  return session.project ?? `Sesión ${session.key.slice(0, 4)}`
}

/** Distinct Claude Code sessions the office knows about, busy or not. */
export function countSessions(agents: Agent[]): number {
  return new Set(agents.flatMap((a) => sessionsOf(a).map((s) => s.key))).size
}

/** Distinct sessions in which any of these agents is working, waiting or failing. */
export function countBusySessions(agents: Agent[]): number {
  return new Set(agents.flatMap((a) => sessionsOf(a).filter((s) => BUSY.includes(s.status)).map((s) => s.key))).size
}
