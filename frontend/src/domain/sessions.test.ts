import { describe, expect, it } from 'vitest'
import type { Agent, AgentSession } from '../types'
import { countBusySessions, countSessions, sessionLabel, sortSessions, withSession } from './sessions'

const session = (key: string, status: AgentSession['status'], at: string, project: string | null = key): AgentSession => ({
  key,
  project,
  status,
  currentTask: `${status} in ${key}`,
  statusChangedAt: at,
})

const agent = (sessions?: AgentSession[]): Agent => ({
  id: 'claude',
  name: 'Claude',
  handle: 'claude',
  departmentId: 'orq',
  kind: 'SUBAGENT',
  status: 'IDLE',
  currentTask: null,
  statusChangedAt: '2026-01-01T00:00:00Z',
  sessions,
})

describe('sessions', () => {
  it('sorts the most urgent first and breaks ties by recency', () => {
    const sorted = sortSessions([
      session('a', 'WORKING', '2026-01-01T00:00:01Z'),
      session('b', 'IDLE', '2026-01-01T00:00:09Z'),
      session('c', 'WORKING', '2026-01-01T00:00:05Z'),
      session('d', 'WAITING', '2026-01-01T00:00:00Z'),
    ])
    expect(sorted.map((s) => s.key)).toEqual(['d', 'c', 'a', 'b'])
  })

  it('a new state in one session leaves the others alone and the agent shows the most urgent', () => {
    let a = withSession(agent(), session('web', 'WORKING', '2026-01-01T00:00:01Z'))
    a = withSession(a, session('api', 'WAITING', '2026-01-01T00:00:02Z'))
    expect(a.status).toBe('WAITING')
    expect(a.currentTask).toBe('WAITING in api')

    a = withSession(a, session('api', 'IDLE', '2026-01-01T00:00:03Z'))
    expect(a.status).toBe('WORKING')
    expect(a.sessions?.map((s) => s.key)).toEqual(['web', 'api'])
  })

  it('counts distinct sessions across agents and works with older backends', () => {
    const one = agent([session('x', 'WORKING', '2026-01-01T00:00:00Z'), session('y', 'IDLE', '2026-01-01T00:00:00Z')])
    const two = { ...agent([session('x', 'WAITING', '2026-01-01T00:00:00Z')]), id: 'plan' }
    expect(countSessions([one, two, agent(undefined)])).toBe(2)
    expect(countBusySessions([one, two])).toBe(1)
  })

  it('labels a session by project, or by its key when the project is unknown', () => {
    expect(sessionLabel(session('3b56e04d', 'IDLE', '', 'shop-api'))).toBe('shop-api')
    expect(sessionLabel(session('3b56e04d', 'IDLE', '', null))).toBe('Sesión 3b56')
  })
})
