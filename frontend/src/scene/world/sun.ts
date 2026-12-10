// Where the sun is over Madrid, from the real clock. Pure functions: easy to test, no DOM.
//
// The sun's position depends only on the instant (UTC) and the place, so the office follows
// Spain's sky whatever timezone the browser is set to. The Europe/Madrid timezone is only used to
// show the clock and to pick "today" for the presets.

export const MADRID = { lat: 40.4168, lon: -3.7038 }
export const MADRID_TZ = 'Europe/Madrid'

export interface SunPosition {
  /** Degrees above the horizon (negative: below). */
  elevation: number
  /** Degrees clockwise from north: 90 east, 180 south, 270 west. */
  azimuth: number
}

const RAD = Math.PI / 180

/** NOAA's low-precision solar position: within about a degree, plenty for lighting. */
export function sunPosition(date: Date, lat = MADRID.lat, lon = MADRID.lon): SunPosition {
  const start = Date.UTC(date.getUTCFullYear(), 0, 1)
  const dayOfYear = Math.floor((date.getTime() - start) / 86_400_000) + 1
  const hours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600
  const g = ((2 * Math.PI) / 365) * (dayOfYear - 1 + (hours - 12) / 24)

  const eqTime =
    229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const decl =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g)

  const trueSolarMinutes = hours * 60 + eqTime + 4 * lon
  const hourAngle = (trueSolarMinutes / 4 - 180) * RAD
  const phi = lat * RAD

  const cosZenith = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(hourAngle)
  const zenith = Math.acos(Math.min(1, Math.max(-1, cosZenith)))
  const azimuth =
    (Math.atan2(Math.sin(hourAngle), Math.cos(hourAngle) * Math.sin(phi) - Math.tan(decl) * Math.cos(phi)) / RAD + 180 + 360) % 360
  return { elevation: 90 - zenith / RAD, azimuth }
}

const PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: MADRID_TZ,
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

/** Wall-clock time in Madrid. */
export function madridTime(date: Date): { hour: number; minute: number; second: number } {
  const get = (type: string) => Number(PARTS.formatToParts(date).find((p) => p.type === type)?.value ?? 0)
  return { hour: get('hour'), minute: get('minute'), second: get('second') }
}

export function madridClock(date: Date): string {
  const { hour, minute } = madridTime(date)
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

/** Today's 00:00 in Madrid (an hour off on the two nights the clocks change, which is fine here). */
export function madridMidnight(date: Date): Date {
  const { hour, minute, second } = madridTime(date)
  return new Date(date.getTime() - ((hour * 60 + minute) * 60 + second) * 1000 - date.getMilliseconds())
}

export function atMadridTime(date: Date, hour: number, minute: number): Date {
  return new Date(madridMidnight(date).getTime() + (hour * 60 + minute) * 60_000)
}

const STEP_MS = 60_000

/**
 * First moment of the Madrid day when the sun crosses `elevation` going up (`rising`) or down.
 * Null when it never does (not the case in Spain, but kept honest).
 */
export function sunCrossing(date: Date, elevation: number, rising: boolean): Date | null {
  const start = madridMidnight(date).getTime()
  let previous = sunPosition(new Date(start)).elevation
  for (let t = start + STEP_MS; t <= start + 86_400_000; t += STEP_MS) {
    const current = sunPosition(new Date(t)).elevation
    if (rising ? previous < elevation && current >= elevation : previous > elevation && current <= elevation) {
      return new Date(t)
    }
    previous = current
  }
  return null
}

/** The moment of the Madrid day when the sun is highest. */
export function solarNoon(date: Date): Date {
  const start = madridMidnight(date).getTime()
  let best = start
  let max = -90
  for (let t = start; t <= start + 86_400_000; t += 5 * STEP_MS) {
    const e = sunPosition(new Date(t)).elevation
    if (e > max) {
      max = e
      best = t
    }
  }
  return new Date(best)
}

export const TIME_PRESETS = ['real', 'amanecer', 'mediodia', 'atardecer', 'noche'] as const
export type TimePreset = (typeof TIME_PRESETS)[number]

/** The instant a preset stands for, on the same Madrid day as `now`. */
export function presetDate(preset: TimePreset, now: Date): Date {
  switch (preset) {
    case 'amanecer':
      return sunCrossing(now, 1, true) ?? atMadridTime(now, 8, 0)
    case 'mediodia':
      return solarNoon(now)
    case 'atardecer':
      return sunCrossing(now, 1, false) ?? atMadridTime(now, 19, 0)
    case 'noche':
      return atMadridTime(now, 23, 30)
    default:
      return now
  }
}

export type DayPhase = 'noche' | 'amanecer' | 'dia' | 'atardecer'

export function dayPhase({ elevation, azimuth }: SunPosition): DayPhase {
  if (elevation < -6) return 'noche'
  if (elevation < 6) return azimuth < 180 ? 'amanecer' : 'atardecer'
  return 'dia'
}
