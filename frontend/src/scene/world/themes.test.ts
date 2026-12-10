import { describe, expect, it } from 'vitest'
import { THEMES, themeFor } from './themes'

describe('themeFor', () => {
  it('gives each business department its own style', () => {
    for (const id of ['dir', 'dev', 'sis', 'fin', 'mkt', 'leg', 'ven', 'rrhh']) expect(themeFor(id, 99).id).toBe(id)
  })

  it('lends a style to unknown departments by position, so none looks unfinished', () => {
    expect(themeFor('research', 0)).toBe(THEMES.dir)
    expect(themeFor('research', 9)).toBe(THEMES.dev)
    expect(themeFor('research', -1)).toBe(THEMES.rrhh)
  })

  it('dresses every style differently', () => {
    const rugs = new Set(Object.values(THEMES).map((t) => `${t.rug.x},${t.rug.y}`))
    const accessories = new Set(Object.values(THEMES).map((t) => t.accessory))
    expect(rugs.size).toBe(8)
    expect(accessories.size).toBe(8)
  })
})
