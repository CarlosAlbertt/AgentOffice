import { create } from 'zustand'

export const QUALITY_LEVELS = ['baja', 'media', 'alta'] as const
export type QualityLevel = (typeof QUALITY_LEVELS)[number]
export type QualityMode = 'auto' | QualityLevel

export interface QualitySettings {
  dpr: number
  antialias: boolean
  shadows: boolean
}

const STORAGE_KEY = 'agentoffice.quality'
const MODES: QualityMode[] = ['auto', ...QUALITY_LEVELS]

/**
 * What each level costs. Pixels dominate on integrated GPUs, so the levers are resolution,
 * the shadow pass and MSAA. Antialiasing is fixed when the WebGL context is created, so only an
 * explicit "baja" turns it off (auto mode never recreates the context).
 */
export function settingsFor(level: QualityLevel, mode: QualityMode, deviceDpr: number): QualitySettings {
  switch (level) {
    case 'alta':
      return { dpr: Math.min(deviceDpr, 1.5), antialias: true, shadows: true }
    case 'media':
      // The shadow pass redraws every mascot and the floor samples it on every pixel.
      return { dpr: 1, antialias: true, shadows: false }
    case 'baja':
      return { dpr: 0.75, antialias: mode !== 'baja', shadows: false }
  }
}

export const stepDown = (level: QualityLevel): QualityLevel => QUALITY_LEVELS[Math.max(0, QUALITY_LEVELS.indexOf(level) - 1)]
export const stepUp = (level: QualityLevel): QualityLevel =>
  QUALITY_LEVELS[Math.min(QUALITY_LEVELS.length - 1, QUALITY_LEVELS.indexOf(level) + 1)]

function readMode(): QualityMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return MODES.includes(saved as QualityMode) ? (saved as QualityMode) : 'auto'
  } catch {
    return 'auto' // storage blocked (private mode, policies)
  }
}

interface QualityState {
  mode: QualityMode
  /** Level picked by the frame-rate monitor while in auto mode. */
  autoLevel: QualityLevel
  setMode: (mode: QualityMode) => void
  degrade: () => void
  upgrade: () => void
}

export const useQuality = create<QualityState>((set) => ({
  mode: readMode(),
  autoLevel: 'alta',
  setMode: (mode) => {
    try {
      localStorage.setItem(STORAGE_KEY, mode)
    } catch {
      /* not persisted: fine */
    }
    set({ mode })
  },
  degrade: () => set((s) => (s.mode === 'auto' ? { autoLevel: stepDown(s.autoLevel) } : s)),
  upgrade: () => set((s) => (s.mode === 'auto' ? { autoLevel: stepUp(s.autoLevel) } : s)),
}))

export const effectiveLevel = (s: Pick<QualityState, 'mode' | 'autoLevel'>): QualityLevel => (s.mode === 'auto' ? s.autoLevel : s.mode)
