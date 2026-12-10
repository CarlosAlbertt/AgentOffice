import { beforeEach, describe, expect, it } from 'vitest'
import { effectiveLevel, settingsFor, stepDown, stepUp, useQuality } from './quality'

describe('quality levels', () => {
  beforeEach(() => useQuality.setState({ mode: 'auto', autoLevel: 'alta' }))

  it('caps the pixel ratio at 1.5 even on 3x screens', () => {
    expect(settingsFor('alta', 'auto', 3).dpr).toBe(1.5)
    expect(settingsFor('alta', 'auto', 1).dpr).toBe(1)
  })

  it('drops shadows first, then resolution', () => {
    expect(settingsFor('media', 'auto', 2)).toEqual({ dpr: 1, antialias: true, shadows: false })
    expect(settingsFor('baja', 'auto', 2)).toEqual({ dpr: 0.75, antialias: true, shadows: false })
  })

  it('turns antialiasing off only when the user picks "baja"', () => {
    expect(settingsFor('baja', 'baja', 2).antialias).toBe(false)
  })

  it('steps within bounds', () => {
    expect(stepDown('baja')).toBe('baja')
    expect(stepUp('alta')).toBe('alta')
    expect(stepDown('alta')).toBe('media')
  })

  it('lets the frame-rate monitor change the level only in auto mode', () => {
    useQuality.getState().degrade()
    expect(effectiveLevel(useQuality.getState())).toBe('media')
    useQuality.setState({ mode: 'alta' })
    useQuality.getState().degrade()
    expect(effectiveLevel(useQuality.getState())).toBe('alta')
  })
})
