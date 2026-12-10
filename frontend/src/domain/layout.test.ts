import { describe, expect, it } from 'vitest'
import { arcSlots } from './layout'

describe('arcSlots', () => {
  it('returns one slot per department, symmetric around the centre', () => {
    const slots = arcSlots(8)
    expect(slots).toHaveLength(8)
    expect(slots[0].x).toBeCloseTo(-slots[7].x)
    expect(slots[0].z).toBeCloseTo(slots[7].z)
  })

  it('turns outer mascots towards the middle', () => {
    const [first, , , , , , , last] = arcSlots(8)
    expect(first.yaw).toBeGreaterThan(0)
    expect(last.yaw).toBeLessThan(0)
  })

  it('handles degenerate counts', () => {
    expect(arcSlots(0)).toEqual([])
    expect(arcSlots(1)).toEqual([{ x: 0, z: 0, yaw: -0 }])
  })
})
