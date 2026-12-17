import { ConeGeometry, IcosahedronGeometry } from 'three'
import { FRONT_PLANTER, FRONT_Z, HALF_WIDTH, type Point, ROOM_FRONT_Z } from '../../domain/building'
import { seeded } from '../../domain/simulation'
import { C, type Kit } from './kit'

// The corridor every floor shares in front of its rooms: a runner rug, exit signs and extinguishers
// on the end walls and, on the upper floors, a planter along the open front (domain/building.ts
// keeps agents out of it). Seen from the street, the planters turn every floor's
// edge into a green band.

const quiet = { shadow: false }
const RUNNER = ['#3f8f8b', '#c8765a', '#6b5b95', '#5f8a5a', '#355c7d']
const BLOOMS = ['#ffffff', '#f6bfd3', '#ffd166', '#c7b2e6', '#ff8a5c', '#f28cb3']
const LEAVES = [C.leaf, C.leafDark, C.leafLight, '#5b9a58']

const corridorZ = (ROOM_FRONT_Z + FRONT_Z - FRONT_PLANTER) / 2

/** Long timber planter along the balustrade with a mix of shrubs, grasses, flowers and small olives. */
function frontPlanter(k: Kit, level: number) {
  const rnd = seeded(500 + level)
  const W = HALF_WIDTH
  const z1 = FRONT_Z - 0.06
  const z0 = FRONT_Z - FRONT_PLANTER + 0.02
  const cz = (z0 + z1) / 2
  const depth = z1 - z0
  const h = 0.42
  const segment = 2.9
  for (let x = -W + 0.15; x < W - 0.2; x += segment + 0.1) {
    const w = Math.min(segment, W - 0.15 - x)
    const cx = x + w / 2
    k.box(w, h, depth, '#b98a5e', cx, h / 2, cz)
    // Slats and a capping rail.
    for (let sx = x + 0.15; sx < x + w; sx += 0.3) k.box(0.015, h - 0.06, 0.01, '#9c7048', sx, h / 2, z0 - 0.003, quiet)
    k.box(w + 0.04, 0.035, depth + 0.04, '#d6b48a', cx, h + 0.017, cz, quiet)
    k.box(w - 0.06, 0.02, depth - 0.06, '#5a4334', cx, h + 0.02, cz, quiet)
    // Planting: a low hedge along the back, flowers and grasses in front, now and then a small olive.
    for (let px = x + 0.18; px < x + w - 0.1; px += 0.26 + rnd() * 0.1) {
      const leaf = LEAVES[Math.floor(rnd() * LEAVES.length)]
      k.add(new IcosahedronGeometry(0.13 + rnd() * 0.04, 0), leaf, px, h + 0.12, z1 - 0.12, { s: [1.1, 0.85, 0.9], ...quiet })
      if (rnd() < 0.45) {
        const bloom = BLOOMS[Math.floor(rnd() * BLOOMS.length)]
        for (let i = 0; i < 3; i++) k.add(new IcosahedronGeometry(0.035, 0), bloom, px + (rnd() - 0.5) * 0.18, h + 0.12 + rnd() * 0.06, z0 + 0.1 + rnd() * 0.1, quiet)
      } else if (rnd() < 0.5) {
        for (let i = 0; i < 4; i++) {
          k.add(new ConeGeometry(0.02, 0.32, 4), i % 2 ? '#8fb86a' : '#a7c77d', px + (i - 1.5) * 0.04, h + 0.17, z0 + 0.13, { rz: (i - 1.5) * 0.18, ...quiet })
        }
      }
    }
    if (rnd() < 0.5) {
      const ox = cx + (rnd() - 0.5) * (w - 0.8)
      k.cyl(0.025, 0.035, 0.6, '#7a5a40', ox, h + 0.3, cz, quiet, 6)
      for (const [dx, dy, r] of [[0, 0.75, 0.2], [0.14, 0.66, 0.15], [-0.13, 0.7, 0.15]] as const) {
        k.ball(r, '#8aa66e', ox + dx, h + dy, cz, { s: [1, 0.8, 0.9] }, 8)
      }
    }
  }
}

/** Woven runner down the corridor, interrupted in front of the room doors. */
function runner(k: Kit, level: number, doors: Point[]) {
  const W = HALF_WIDTH
  const color = RUNNER[level % RUNNER.length]
  const width = 0.95
  const cuts = doors.map((d) => d.x).sort((a, b) => a - b)
  let from = -W + 0.6
  for (const cut of [...cuts, W - 0.6 + 0.9]) {
    const to = cut - 0.9
    if (to - from > 1) {
      const cx = (from + to) / 2
      const len = to - from
      k.box(len, 0.012, width, color, cx, 0.006, corridorZ, quiet)
      for (const s of [-1, 1]) k.box(len - 0.1, 0.014, 0.05, '#f3ead9', cx, 0.007, corridorZ + s * (width / 2 - 0.09), quiet)
      for (let x = from + 0.5; x < to - 0.3; x += 0.6) k.box(0.18, 0.014, 0.18, '#f3ead9', x, 0.007, corridorZ, { ry: Math.PI / 4, ...quiet })
    }
    from = cut + 0.9
  }
}

/** Exit sign over the end of the corridor and an extinguisher on its bracket. */
function safety(k: Kit, side: number) {
  const x = side * (HALF_WIDTH - 0.04)
  const g = k.at(x, corridorZ, -side * (Math.PI / 2), 2.9)
  k.box(0.42, 0.18, 0.05, '#2fa463', 0, 0, 0, { parent: g, ...quiet })
  k.box(0.3, 0.08, 0.01, '#f7f5f0', 0.02, 0, 0.03, { parent: g, ...quiet })
  k.box(0.06, 0.1, 0.012, '#f7f5f0', -0.15, 0, 0.03, { parent: g, ...quiet })
  const e = k.at(side * (HALF_WIDTH - 0.12), corridorZ + 0.7)
  k.cyl(0.07, 0.07, 0.46, '#d9483b', 0, 0.5, 0, { parent: e, mat: 'glossy' }, 12)
  k.ball(0.07, '#d9483b', 0, 0.73, 0, { parent: e, mat: 'glossy', ...quiet }, 10)
  k.box(0.06, 0.05, 0.1, C.charcoal, 0, 0.8, 0, { parent: e, ...quiet })
  k.box(0.12, 0.16, 0.002, '#f7f5f0', 0, 0.5, 0.071, { parent: e, ...quiet })
}

/** Dresses a floor's corridor. `doors` are the openings in the room fronts. */
export function corridor(k: Kit, level: number, doors: Point[]) {
  runner(k, level, doors)
  if (level > 0) frontPlanter(k, level)
  for (const side of [-1, 1]) safety(k, side)
}
