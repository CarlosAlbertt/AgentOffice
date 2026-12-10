import { describe, expect, it } from 'vitest'
import { atMadridTime, dayPhase, madridClock, presetDate, solarNoon, sunCrossing, sunPosition } from './sun'

const minutesApart = (a: Date, b: Date) => Math.abs(a.getTime() - b.getTime()) / 60_000

describe('sun over Madrid', () => {
  it('stands about 73° high at the June solstice noon and 26° in December', () => {
    expect(sunPosition(new Date('2026-06-21T12:15:00Z')).elevation).toBeCloseTo(73, 0)
    expect(sunPosition(new Date('2026-12-21T12:15:00Z')).elevation).toBeCloseTo(26, 0)
  })

  it('rises in the east, culminates in the south and sets in the west', () => {
    expect(sunPosition(new Date('2026-03-20T07:00:00Z')).azimuth).toBeGreaterThan(80)
    expect(sunPosition(new Date('2026-03-20T07:00:00Z')).azimuth).toBeLessThan(110)
    expect(sunPosition(new Date('2026-03-20T12:15:00Z')).azimuth).toBeCloseTo(180, -1)
    expect(sunPosition(new Date('2026-03-20T18:00:00Z')).azimuth).toBeGreaterThan(250)
  })

  it('matches published sunrise and sunset times (±6 min)', () => {
    // Madrid, 21 Dec 2026: sunrise 08:33 CET, sunset 17:51 CET. 21 Jun 2026: 06:44 and 21:48 CEST.
    expect(minutesApart(sunCrossing(new Date('2026-12-21T12:00:00Z'), -0.833, true)!, new Date('2026-12-21T07:33:00Z'))).toBeLessThan(6)
    expect(minutesApart(sunCrossing(new Date('2026-12-21T12:00:00Z'), -0.833, false)!, new Date('2026-12-21T16:51:00Z'))).toBeLessThan(6)
    expect(minutesApart(sunCrossing(new Date('2026-06-21T12:00:00Z'), -0.833, true)!, new Date('2026-06-21T04:44:00Z'))).toBeLessThan(6)
    expect(minutesApart(sunCrossing(new Date('2026-06-21T12:00:00Z'), -0.833, false)!, new Date('2026-06-21T19:48:00Z'))).toBeLessThan(6)
  })

  it('works on Madrid time whatever the browser timezone', () => {
    const date = atMadridTime(new Date('2026-07-01T10:00:00Z'), 21, 5)
    expect(madridClock(date)).toBe('21:05')
    expect(date.toISOString()).toBe('2026-07-01T19:05:00.000Z') // CEST = UTC+2
    expect(madridClock(atMadridTime(new Date('2026-01-15T10:00:00Z'), 9, 30))).toBe('09:30')
  })

  it('presets land on the right part of the day', () => {
    const now = new Date('2026-12-10T15:00:00Z')
    expect(dayPhase(sunPosition(presetDate('amanecer', now)))).toBe('amanecer')
    expect(dayPhase(sunPosition(presetDate('mediodia', now)))).toBe('dia')
    expect(dayPhase(sunPosition(presetDate('atardecer', now)))).toBe('atardecer')
    expect(dayPhase(sunPosition(presetDate('noche', now)))).toBe('noche')
    expect(presetDate('real', now)).toBe(now)
    expect(madridClock(solarNoon(now))).toMatch(/^13:/) // CET: solar noon is around 13:5x in Madrid
  })
})
