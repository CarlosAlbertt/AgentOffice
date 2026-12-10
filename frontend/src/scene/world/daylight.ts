import { Color } from 'three'

// Lighting of the office as a function of the sun's elevation. Keyframes are art-directed, not
// physical: nights are warm and cosy inside (lamps on, cool moonlight outside), days are bright.

export interface Daylight {
  skyTop: Color
  skyHorizon: Color
  /** Colour of the sun disc and its glow in the windows. */
  sunGlow: Color
  /** Key light: the sun by day, the ceiling lights by night. */
  key: Color
  keyIntensity: number
  /** 0 = key light follows the sun, 1 = it is the interior ceiling light. */
  keyInterior: number
  /** Cool light coming in through the windows behind the mascots. */
  fill: Color
  fillIntensity: number
  hemiSky: Color
  hemiGround: Color
  hemiIntensity: number
  /** Strength of the studio reflections on the mascots. */
  environment: number
  /** 0..1: lamps, string lights and lit windows outside. */
  lamps: number
  stars: number
  /** Sunbeams through the windows. */
  rays: number
  /** Building silhouettes outside. */
  city: Color
  background: Color
}

interface Key {
  at: number
  skyTop: string
  skyHorizon: string
  sunGlow: string
  key: string
  keyIntensity: number
  keyInterior: number
  fill: string
  fillIntensity: number
  hemiSky: string
  hemiGround: string
  hemiIntensity: number
  environment: number
  lamps: number
  stars: number
  rays: number
  city: string
  background: string
}

// Sorted by elevation (degrees).
const KEYS: Key[] = [
  { at: -18, skyTop: '#070b1f', skyHorizon: '#16204a', sunGlow: '#000000', key: '#ffc58a', keyIntensity: 0.5, keyInterior: 1, fill: '#5a6fb5', fillIntensity: 0.16, hemiSky: '#ffc88f', hemiGround: '#24190f', hemiIntensity: 0.38, environment: 0.28, lamps: 1, stars: 1, rays: 0, city: '#0e1326', background: '#0b0d18' },
  { at: -7, skyTop: '#141f4d', skyHorizon: '#7b5a8c', sunGlow: '#3a2240', key: '#ffc58a', keyIntensity: 0.6, keyInterior: 1, fill: '#7c83c4', fillIntensity: 0.22, hemiSky: '#ffcc98', hemiGround: '#2a1e16', hemiIntensity: 0.45, environment: 0.38, lamps: 1, stars: 0.5, rays: 0, city: '#1a1d38', background: '#141530' },
  { at: -2, skyTop: '#2d3f7a', skyHorizon: '#f08a5d', sunGlow: '#ff7a45', key: '#ffb27a', keyIntensity: 0.85, keyInterior: 0.6, fill: '#f0a07c', fillIntensity: 0.4, hemiSky: '#ffd0a8', hemiGround: '#3a2a22', hemiIntensity: 0.65, environment: 0.6, lamps: 0.85, stars: 0.05, rays: 0.25, city: '#2a2440', background: '#2a2340' },
  { at: 3, skyTop: '#4d6fae', skyHorizon: '#ffa766', sunGlow: '#ffb060', key: '#ffae6b', keyIntensity: 1.25, keyInterior: 0.15, fill: '#ffc8a0', fillIntensity: 0.55, hemiSky: '#ffe0c0', hemiGround: '#4a3a2e', hemiIntensity: 0.75, environment: 0.8, lamps: 0.45, stars: 0, rays: 0.9, city: '#5a5472', background: '#4b4a66' },
  { at: 12, skyTop: '#5b92d6', skyHorizon: '#ffd9ad', sunGlow: '#ffe1a8', key: '#ffd9aa', keyIntensity: 1.5, keyInterior: 0, fill: '#e2ecff', fillIntensity: 0.6, hemiSky: '#eaf2ff', hemiGround: '#6e5c4a', hemiIntensity: 0.85, environment: 0.95, lamps: 0.08, stars: 0, rays: 1, city: '#8592ad', background: '#7d8fb0' },
  { at: 30, skyTop: '#3d84dc', skyHorizon: '#a9d2f2', sunGlow: '#fff4d6', key: '#fff1dc', keyIntensity: 1.65, keyInterior: 0, fill: '#dbe8ff', fillIntensity: 0.65, hemiSky: '#eef5ff', hemiGround: '#7d6b58', hemiIntensity: 0.9, environment: 1, lamps: 0, stars: 0, rays: 0.85, city: '#7d8ca6', background: '#8fa8cc' },
  { at: 75, skyTop: '#357bd6', skyHorizon: '#a2cdf0', sunGlow: '#ffffff', key: '#fff6ea', keyIntensity: 1.75, keyInterior: 0, fill: '#dbe8ff', fillIntensity: 0.65, hemiSky: '#f0f6ff', hemiGround: '#806e5a', hemiIntensity: 0.95, environment: 1, lamps: 0, stars: 0, rays: 0.7, city: '#8291ab', background: '#8fa8cc' },
]

const COLOR_KEYS = ['skyTop', 'skyHorizon', 'sunGlow', 'key', 'fill', 'hemiSky', 'hemiGround', 'city', 'background'] as const
const NUMBER_KEYS = ['keyIntensity', 'keyInterior', 'fillIntensity', 'hemiIntensity', 'environment', 'lamps', 'stars', 'rays'] as const

export function createDaylight(): Daylight {
  const d = {} as Record<string, Color | number>
  for (const k of COLOR_KEYS) d[k] = new Color()
  for (const k of NUMBER_KEYS) d[k] = 0
  return d as unknown as Daylight
}

const a = new Color()
const b = new Color()
const smooth = (k: number) => k * k * (3 - 2 * k)

/** Writes the lighting for a sun elevation into `out` (no allocation: safe to call every frame). */
export function daylightFor(elevation: number, out: Daylight = createDaylight()): Daylight {
  const e = Math.min(KEYS[KEYS.length - 1].at, Math.max(KEYS[0].at, elevation))
  let i = 0
  while (i < KEYS.length - 2 && e > KEYS[i + 1].at) i++
  const lo = KEYS[i]
  const hi = KEYS[i + 1]
  const k = smooth((e - lo.at) / (hi.at - lo.at))
  for (const key of COLOR_KEYS) {
    out[key].copy(a.set(lo[key]).lerp(b.set(hi[key]), k))
  }
  for (const key of NUMBER_KEYS) {
    out[key] = lo[key] + (hi[key] - lo[key]) * k
  }
  return out
}
