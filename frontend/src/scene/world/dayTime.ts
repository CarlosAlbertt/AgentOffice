import { create } from 'zustand'
import { TIME_PRESETS, type TimePreset, atMadridTime, madridClock, presetDate } from './sun'

// Which moment the office shows: Madrid's real time (default) or a preset picked in the HUD.
// `?hora=atardecer` or `?hora=21:30` in the URL forces one, handy for demos and screenshots.

interface DayTimeState {
  preset: TimePreset
  /** Fixed Madrid wall-clock time from the URL, overriding the preset. */
  fixed: { hour: number; minute: number } | null
  setPreset: (preset: TimePreset) => void
}

function fromUrl(): Pick<DayTimeState, 'preset' | 'fixed'> {
  const value = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('hora')
  if (!value) return { preset: 'real', fixed: null }
  if ((TIME_PRESETS as readonly string[]).includes(value)) return { preset: value as TimePreset, fixed: null }
  const match = /^(\d{1,2}):(\d{2})$/.exec(value)
  if (match && Number(match[1]) < 24 && Number(match[2]) < 60) {
    return { preset: 'real', fixed: { hour: Number(match[1]), minute: Number(match[2]) } }
  }
  return { preset: 'real', fixed: null }
}

export const useDayTime = create<DayTimeState>((set) => ({
  ...fromUrl(),
  setPreset: (preset) => set({ preset, fixed: null }),
}))

// Presets need a one-minute scan of the day: cache them per Madrid day.
const cache = new Map<string, Date>()

/** The instant the office should show. */
export function shownDate(state: Pick<DayTimeState, 'preset' | 'fixed'>, now: Date): Date {
  if (state.fixed) return atMadridTime(now, state.fixed.hour, state.fixed.minute)
  if (state.preset === 'real') return now
  const key = `${state.preset}|${atMadridTime(now, 0, 0).toISOString()}`
  let date = cache.get(key)
  if (!date) {
    date = presetDate(state.preset, now)
    cache.set(key, date)
  }
  return date
}

export const PRESET_LABEL: Record<TimePreset, string> = {
  real: 'Hora real',
  amanecer: 'Amanecer',
  mediodia: 'Mediodía',
  atardecer: 'Atardecer',
  noche: 'Noche',
}

export { madridClock }
