import { create } from 'zustand'

export const QUALITY_LEVELS = ['baja', 'media', 'alta'] as const
export type QualityLevel = (typeof QUALITY_LEVELS)[number]
export type QualityMode = 'auto' | QualityLevel

export interface QualitySettings {
  dpr: number
  antialias: boolean
  shadows: boolean
  /** Real light from the lamps (two point lights). Without it lamps still glow, they just light nothing. */
  lampLights: boolean
  /** Ambient occlusion pass: soft contact shadow in corners and under furniture. Costs a few full-screen passes. */
  ao: boolean
}

const STORAGE_KEY = 'agentoffice.quality'
const MODES: QualityMode[] = ['auto', ...QUALITY_LEVELS]
const MIN_AUTO_DPR = 0.6
const MAX_DPR = 1.5

/**
 * Fixed levels. Pixels dominate on integrated GPUs (measured on a real laptop: 11 / 22 / 45 fps for
 * alta / media / baja), so resolution is the main lever, then the shadow pass, then MSAA.
 * Antialiasing is fixed when the WebGL context is created, so only an explicit "baja" turns it off.
 */
export function settingsFor(level: QualityLevel, mode: QualityMode, deviceDpr: number): QualitySettings {
  switch (level) {
    case 'alta':
      return { dpr: Math.min(deviceDpr, MAX_DPR), antialias: true, shadows: true, lampLights: true, ao: true }
    case 'media':
      return { dpr: 1, antialias: true, shadows: false, lampLights: true, ao: false }
    case 'baja':
      return { dpr: 0.75, antialias: mode !== 'baja', shadows: false, lampLights: false, ao: false }
  }
}

/**
 * Auto mode: resolution follows the frame-rate monitor continuously (factor 0..1), so each machine
 * settles at the sharpest picture that keeps 50-60 fps. Shadows only when there is plenty of room.
 */
export function autoSettings(factor: number, deviceDpr: number): QualitySettings {
  const k = Math.min(1, Math.max(0, factor))
  const top = Math.max(MIN_AUTO_DPR, Math.min(deviceDpr, MAX_DPR))
  const dpr = Math.round((MIN_AUTO_DPR + k * (top - MIN_AUTO_DPR)) * 20) / 20 // 0.05 steps: no resize churn
  return { dpr, antialias: true, shadows: k >= 0.9, lampLights: k >= 0.5, ao: k >= 0.9 }
}

export const levelForFactor = (factor: number): QualityLevel => (factor >= 0.9 ? 'alta' : factor >= 0.5 ? 'media' : 'baja')

function readMode(): QualityMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return MODES.includes(saved as QualityMode) ? (saved as QualityMode) : 'auto'
  } catch {
    return 'auto' // storage blocked (private mode, policies)
  }
}

/** Renderers that mean the browser draws WebGL on the CPU: everything will be slow. */
export const isSoftwareRenderer = (renderer: string | null) =>
  !!renderer && /swiftshader|basic render|llvmpipe|softpipe|software/i.test(renderer)

interface QualityState {
  mode: QualityMode
  /** Frame-rate monitor factor while in auto mode: 1 = full quality. */
  autoFactor: number
  /** GPU the browser reports (when it does), for diagnostics. */
  renderer: string | null
  setMode: (mode: QualityMode) => void
  setAutoFactor: (factor: number) => void
  setRenderer: (renderer: string | null) => void
}

export const useQuality = create<QualityState>((set) => ({
  mode: readMode(),
  autoFactor: 1,
  renderer: null,
  setMode: (mode) => {
    try {
      localStorage.setItem(STORAGE_KEY, mode)
    } catch {
      /* not persisted: fine */
    }
    set({ mode })
  },
  setAutoFactor: (autoFactor) => set({ autoFactor }),
  setRenderer: (renderer) => set({ renderer }),
}))

export const effectiveLevel = (s: Pick<QualityState, 'mode' | 'autoFactor'>): QualityLevel =>
  s.mode === 'auto' ? levelForFactor(s.autoFactor) : s.mode

export const currentSettings = (s: Pick<QualityState, 'mode' | 'autoFactor'>, deviceDpr: number): QualitySettings =>
  s.mode === 'auto' ? autoSettings(s.autoFactor, deviceDpr) : settingsFor(s.mode, s.mode, deviceDpr)
