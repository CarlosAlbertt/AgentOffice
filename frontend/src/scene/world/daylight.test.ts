import { describe, expect, it } from 'vitest'
import { createDaylight, daylightFor } from './daylight'

describe('daylight', () => {
  it('lamps and stars are on at night and off at noon', () => {
    const night = daylightFor(-30)
    const noon = daylightFor(60)
    expect(night.lamps).toBe(1)
    expect(night.stars).toBe(1)
    expect(night.keyInterior).toBe(1)
    expect(noon.lamps).toBe(0)
    expect(noon.stars).toBe(0)
    expect(noon.keyInterior).toBe(0)
  })

  it('brightens monotonically from night to morning (the day sky then deepens to blue)', () => {
    let previous = -Infinity
    for (let e = -20; e <= 12; e += 1) {
      const d = daylightFor(e)
      const sky = d.skyTop.r + d.skyTop.g + d.skyTop.b
      expect(sky).toBeGreaterThanOrEqual(previous - 1e-3)
      previous = sky
    }
  })

  it('sunset glows orange: red beats blue on the horizon', () => {
    const d = daylightFor(1)
    expect(d.skyHorizon.r).toBeGreaterThan(d.skyHorizon.b)
    expect(d.rays).toBeGreaterThan(0.3)
  })

  it('reuses the target object', () => {
    const out = createDaylight()
    const top = out.skyTop
    expect(daylightFor(10, out)).toBe(out)
    expect(out.skyTop).toBe(top)
  })
})
