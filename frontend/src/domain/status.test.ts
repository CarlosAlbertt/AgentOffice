import { describe, expect, it } from 'vitest'
import type { Agent, AgentStatus } from '../types'
import { countBusy, departmentStatus, leadAgent, moodOf, timeAgo } from './status'

const agent = (id: string, status: AgentStatus, at = '2026-01-01T00:00:00Z', kind: Agent['kind'] = 'SUBAGENT'): Agent => ({
  id,
  name: id,
  handle: id,
  departmentId: 'd',
  kind,
  status,
  currentTask: `${id} task`,
  statusChangedAt: at,
})

describe('departmentStatus', () => {
  it('puts waiting on a human above errors and work', () => {
    expect(departmentStatus([agent('a', 'WORKING'), agent('b', 'WAITING'), agent('c', 'ERROR')])).toBe('WAITING')
  })

  it('shows errors before plain work', () => {
    expect(departmentStatus([agent('a', 'WORKING'), agent('b', 'ERROR')])).toBe('ERROR')
  })

  it('ignores planned agents and reports a planned-only department as offline', () => {
    expect(departmentStatus([agent('p', 'OFFLINE', undefined, 'PLANNED')])).toBe('OFFLINE')
    expect(departmentStatus([agent('a', 'IDLE'), agent('p', 'OFFLINE', undefined, 'PLANNED')])).toBe('IDLE')
  })
})

describe('leadAgent', () => {
  it('picks the most recent agent in the winning status', () => {
    const lead = leadAgent([
      agent('old', 'WORKING', '2026-01-01T00:00:00Z'),
      agent('new', 'WORKING', '2026-01-01T00:05:00Z'),
      agent('idle', 'IDLE', '2026-01-01T00:09:00Z'),
    ])
    expect(lead?.id).toBe('new')
  })
})

describe('moodOf / countBusy', () => {
  it('maps statuses to the four mascot moods', () => {
    expect(['IDLE', 'WORKING', 'WAITING', 'ERROR', 'OFFLINE'].map((s) => moodOf(s as AgentStatus))).toEqual([
      'free',
      'work',
      'wait',
      'error',
      'free',
    ])
  })

  it('counts agents that are doing or blocking something', () => {
    expect(countBusy([agent('a', 'WORKING'), agent('b', 'IDLE'), agent('c', 'WAITING')])).toBe(2)
  })
})

describe('timeAgo', () => {
  const now = Date.parse('2026-01-01T12:00:00Z')
  it('says "ahora" for the last few seconds and minutes after that', () => {
    expect(timeAgo('2026-01-01T11:59:50Z', now)).toBe('ahora')
    expect(timeAgo('2026-01-01T11:55:00Z', now)).toMatch(/5 min/)
  })
  it('returns an empty string for garbage', () => {
    expect(timeAgo('not a date', now)).toBe('')
  })
})
