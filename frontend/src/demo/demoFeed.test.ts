import { describe, expect, it } from 'vitest'
import { demoCatalog, demoStep } from './demoFeed'

describe('demo feed', () => {
  it('builds the eight business departments with planned agents left offline', () => {
    const catalog = demoCatalog()
    expect(catalog.map((d) => d.id)).toEqual(['dir', 'dev', 'sis', 'fin', 'mkt', 'leg', 'ven', 'rrhh'])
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
    // session 0, no interaction, first agent (claude), low roll
    const rolls = [0, 0.5, 0, 0]
    const step = demoStep(demoCatalog(), 7, () => rolls.shift() ?? 0)
    expect(step?.[0].status).toBe('WORKING')
    expect(step?.[1]).toMatchObject({ id: 7, hookEvent: 'PreToolUse', agentId: 'claude', project: 'tienda-api' })
    expect(step?.[0].sessions).toHaveLength(1)
  })

  it('keeps one state per session: work in one window survives rest in the other', () => {
    const catalog = demoCatalog()
    // session 0, no interaction, target claude, roll 0 -> WORKING in tienda-api
    const first = [0, 0.5, 0, 0]
    const [working] = demoStep(catalog, 1, () => first.shift() ?? 0)!
    catalog[0].agents[0] = working
    // session 1 (0.9), no interaction, target claude, idle there, low roll -> WORKING
    const rolls = [0.9, 0.5, 0, 0]
    const [both] = demoStep(catalog, 2, () => rolls.shift() ?? 0)!
    expect(both.sessions?.map((s) => s.project).sort()).toEqual(['tienda-api', 'web-cliente'])
    expect(both.status).toBe('WORKING')
  })

  it('now and then has one agent ask another, as the backend reports it', () => {
    const step = demoStep(demoCatalog(), 9, () => 0)
    expect(step?.[1]).toMatchObject({ agentId: 'general-purpose', fromAgentId: 'claude', status: 'WORKING' })
    expect(step?.[0].status).toBe('WORKING')
  })
})
