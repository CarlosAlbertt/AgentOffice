import { describe, expect, it } from 'vitest'
import { autoSettings, currentSettings, effectiveLevel, isSoftwareRenderer, levelForFactor, settingsFor } from './quality'

describe('fixed quality levels', () => {
  it('caps the pixel ratio at 1.5 even on 3x screens', () => {
    expect(settingsFor('alta', 'alta', 3).dpr).toBe(1.5)
    expect(settingsFor('alta', 'alta', 1).dpr).toBe(1)
  })

  it('drops shadows first, then resolution', () => {
    expect(settingsFor('media', 'media', 2)).toEqual({ dpr: 1, antialias: true, shadows: false, lampLights: true, ao: false })
    expect(settingsFor('baja', 'auto', 2)).toEqual({ dpr: 0.75, antialias: true, shadows: false, lampLights: false, ao: false })
  })

  it('turns antialiasing off only when the user picks "baja"', () => {
    expect(settingsFor('baja', 'baja', 2).antialias).toBe(false)
  })
})

describe('auto quality', () => {
  it('scales resolution continuously between 0.6 and the device limit', () => {
    expect(autoSettings(1, 2)).toEqual({ dpr: 1.5, antialias: true, shadows: true, lampLights: true, ao: true })
    expect(autoSettings(0, 2).dpr).toBe(0.6)
    expect(autoSettings(0.5, 1).dpr).toBe(0.8)
  })

  it('rounds to 0.05 steps and clamps the factor', () => {
    expect((autoSettings(0.33, 1.5).dpr * 100) % 5).toBeCloseTo(0)
    expect(autoSettings(7, 1).dpr).toBe(1)
    expect(autoSettings(-1, 1).dpr).toBe(0.6)
  })

  it('keeps shadows only with plenty of headroom and never drops antialiasing', () => {
    expect(autoSettings(0.8, 2).shadows).toBe(false)
    expect(autoSettings(0, 2).antialias).toBe(true)
  })

  it('reports a level for the selector label and uses auto settings only in auto mode', () => {
    expect([levelForFactor(1), levelForFactor(0.6), levelForFactor(0.2)]).toEqual(['alta', 'media', 'baja'])
    expect(effectiveLevel({ mode: 'media', autoFactor: 1 })).toBe('media')
    expect(currentSettings({ mode: 'auto', autoFactor: 0 }, 2).dpr).toBe(0.6)
    expect(currentSettings({ mode: 'alta', autoFactor: 0 }, 2).dpr).toBe(1.5)
  })
})

describe('isSoftwareRenderer', () => {
  it('recognises CPU renderers', () => {
    expect(isSoftwareRenderer('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)')).toBe(true)
    expect(isSoftwareRenderer('ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0)')).toBe(true)
    expect(isSoftwareRenderer('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)')).toBe(false)
    expect(isSoftwareRenderer(null)).toBe(false)
  })
})
