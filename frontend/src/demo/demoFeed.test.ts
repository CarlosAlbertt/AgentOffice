import { describe, expect, it } from 'vitest'
import { demoCatalog, demoStep } from './demoFeed'

describe('demo feed', () => {
  it('builds the eight departments with a planned agent left offline', () => {
    const catalog = demoCatalog()
    expect(catalog.map((d) => d.id)).toEqual(['orq', 'inv', 'ing', 'cal', 'sop', 'com', 'doc', 'aut'])
    expect(catalog.flatMap((d) => d.agents).find((a) => a.id === 'sentinel')?.status).toBe('OFFLINE')
  })

  it('never animates planned agents', () => {
    const catalog = demoCatalog()
    for (let i = 0; i < 200; i++) {
      const step = demoStep(catalog, i)
      expect(step?.[0].kind).not.toBe('PLANNED')
    }
  })

  it('sends an idle agent to work on a low roll', () => {
    const rolls = [0, 0, 0]
    const step = demoStep(demoCatalog(), 7, () => rolls.shift() ?? 0)
    expect(step?.[0].status).toBe('WORKING')
    expect(step?.[1]).toMatchObject({ id: 7, hookEvent: 'PreToolUse', agentId: 'claude', project: 'tienda-api' })
    expect(step?.[0].sessions).toHaveLength(1)
  })

  it('keeps one state per session: work in one window survives rest in the other', () => {
    const catalog = demoCatalog()
    // target claude, session 0, roll 0 -> WORKING in tienda-api
    const [working] = demoStep(catalog, 1, () => 0)!
    catalog[0].agents[0] = working
    // target claude, session 1 (0.9), idle there, low roll -> WORKING
    const rolls = [0, 0.9, 0, 0]
    const [both] = demoStep(catalog, 2, () => rolls.shift() ?? 0)!
    expect(both.sessions?.map((s) => s.project).sort()).toEqual(['tienda-api', 'web-cliente'])
    expect(both.status).toBe('WORKING')
  })
})
