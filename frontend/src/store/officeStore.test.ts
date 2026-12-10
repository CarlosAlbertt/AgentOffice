import { describe, expect, it } from 'vitest'
import type { Activity, Agent, Department } from '../types'
import { mergeActivity, upsertAgent } from './officeStore'

const agent = (id: string, departmentId: string, status: Agent['status'] = 'IDLE'): Agent => ({
  id,
  name: id,
  handle: id,
  departmentId,
  kind: 'SUBAGENT',
  status,
  currentTask: null,
  statusChangedAt: '2026-01-01T00:00:00Z',
})
const dept = (id: string, agents: Agent[]): Department => ({ id, name: id, color: '#000000', mascot: id, agents })
const event = (id: number): Activity => ({
  id,
  agentId: 'a',
  hookEvent: 'PreToolUse',
  toolName: null,
  summary: null,
  status: 'WORKING',
  createdAt: '2026-01-01T00:00:00Z',
})

describe('upsertAgent', () => {
  it('updates an agent in place and keeps untouched departments by reference', () => {
    const other = dept('b', [agent('y', 'b')])
    const before = [dept('a', [agent('x', 'a')]), other]
    const after = upsertAgent(before, agent('x', 'a', 'WORKING'))
    expect(after[0].agents[0].status).toBe('WORKING')
    expect(after[1]).toBe(other)
  })

  it('moves an agent whose department changed', () => {
    const after = upsertAgent([dept('a', [agent('x', 'a')]), dept('b', [])], agent('x', 'b'))
    expect(after[0].agents).toHaveLength(0)
    expect(after[1].agents.map((a) => a.id)).toEqual(['x'])
  })

  it('ignores agents of unknown departments', () => {
    const before = [dept('a', [])]
    expect(upsertAgent(before, agent('x', 'zzz'))).toBe(before)
  })
})

describe('mergeActivity', () => {
  it('keeps newest first and drops replays', () => {
    const feed = mergeActivity(mergeActivity([event(1)], event(3)), event(2))
    expect(feed.map((a) => a.id)).toEqual([3, 2, 1])
    expect(mergeActivity(feed, event(2))).toBe(feed)
  })

  it('is bounded', () => {
    let feed: Activity[] = []
    for (let i = 0; i < 100; i++) feed = mergeActivity(feed, event(i))
    expect(feed).toHaveLength(60)
    expect(feed[0].id).toBe(99)
  })
})
