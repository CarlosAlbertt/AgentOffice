import { CylinderGeometry, PlaneGeometry, Vector3 } from 'three'
import {
  BACK_Z,
  BAYS,
  BAY_WIDTH,
  CEILING,
  CORE_BACK,
  CORE_WIDTH,
  DOOR_WIDTH,
  FLOOR_HEIGHT,
  FRONT_Z,
  HALF_WIDTH,
  PARTITION_BASE,
  type Point,
  ROOM_FRONT_Z,
  SLAB,
  type Wall,
  bayCentre,
  bayX0,
} from '../../domain/building'
import { ATLAS, DECOR, FLOOR_SIGNS, type Rect, floorSignRect } from './atlas'
import { C, type Kit, type LevelOut } from './kit'

// The bones of the tower: slabs and their front bands, the back wall with its windows, the glass
// partitions and fronts, the lift core and the roof. Pieces are built in the local frame of their
// floor (y = 0 on its surface); the floors are stacked by their groups.

/** Back windows: one per bay, centred, between a sill and a head. */
export const SILL = 0.75
export const HEAD = 3.0
export const WINDOW_HALF = 2.3
/** Lift housing on the roof. */
export const PENTHOUSE = 3.2
const WALL_T = 0.25
const PLASTER = '#efe6d8'
const CLADDING = '#e4dccf'
const FASCIA = '#39414a'
const ALU = '#aeb5bd'
const FRAME = '#4a5058'
const STONE = '#d8cbb6'
const GLASS = '#cfe6ee'
const quiet = { shadow: false }
/** The stone texture covers this many metres. */
const TILE_SPAN = 2.4

/** Polished stone floor over a rectangle, in pieces of at most one texture repeat. */
export function stoneTiles(k: Kit, x0: number, z0: number, x1: number, z1: number, y = 0.004) {
  const r = ATLAS.stone
  for (let x = x0; x < x1 - 1e-6; x += TILE_SPAN) {
    for (let z = z0; z < z1 - 1e-6; z += TILE_SPAN) {
      const w = Math.min(TILE_SPAN, x1 - x)
      const d = Math.min(TILE_SPAN, z1 - z)
      const sub: Rect = { x: r.x, y: r.y, w: (r.w * w) / TILE_SPAN, h: (r.h * d) / TILE_SPAN }
      k.print(w, d, sub, x + w / 2, y, z + d / 2, { rx: -Math.PI / 2 })
    }
  }
}

/** Floor surface: planks everywhere, stone along the corridor and in front of the lifts. */
export function floorSurface(k: Kit, roof: boolean) {
  const W = HALF_WIDTH
  if (roof) return
  k.add(new PlaneGeometry(2 * W, FRONT_Z - BACK_Z), '#ffffff', 0, 0.002, (FRONT_Z + BACK_Z) / 2, { rx: -Math.PI / 2, mat: 'floor', shadow: false })
  stoneTiles(k, -W, ROOM_FRONT_Z, W, FRONT_Z)
  stoneTiles(k, -CORE_WIDTH / 2, CORE_BACK, CORE_WIDTH / 2, ROOM_FRONT_Z)
}

/**
 * The slab under a floor, seen from the front as a dark band; its underside is the ceiling of the
 * floor below, with light panels that glow at night. The ground floor sits on a stone plinth.
 */
export function slab(k: Kit, level: number) {
  const W = HALF_WIDTH
  const depth = FRONT_Z - BACK_Z + WALL_T
  const cz = (FRONT_Z + BACK_Z - WALL_T) / 2
  if (level === 0) {
    k.box(2 * W + 0.6, 0.32, depth + 0.3, '#b9b1a4', 0, -0.16, cz + 0.15, quiet)
    // Steps up to the entrance.
    for (let i = 0; i < 2; i++) k.box(4.6 - i * 0.4, 0.11, 0.45, '#cfc7b9', -10.2, -0.055 - i * 0.11, FRONT_Z + 0.45 + i * 0.4, quiet)
    return
  }
  k.box(2 * W + 0.5, SLAB, depth, '#efe9df', 0, -SLAB / 2, cz, quiet)
  k.box(2 * W + 0.5, SLAB + 0.12, 0.08, FASCIA, 0, -SLAB / 2 - 0.04, FRONT_Z + 0.04, { ...quiet, mat: 'glossy' })
  k.box(2 * W + 0.5, 0.025, 0.1, ALU, 0, -0.012, FRONT_Z + 0.05, { ...quiet, mat: 'glossy' })
  // Ceiling of the floor below: light panels in the bays, a strip along the corridor.
  const y = -SLAB - 0.012
  for (let bay = 0; bay < BAYS; bay++) {
    const cx = bayCentre(bay)
    for (const dx of [-2.2, 0, 2.2]) for (const z of [-3.2, -0.6]) k.box(1.2, 0.025, 0.6, '#ffffff', cx + dx, y, z, { ...quiet, mat: 'shade' })
  }
  k.box(2 * W - 1, 0.025, 0.14, '#ffffff', 0, y, (ROOM_FRONT_Z + FRONT_Z) / 2, { ...quiet, mat: 'shade' })
  for (const x of [-1.5, 1.5]) k.cyl(0.18, 0.18, 0.025, '#ffffff', x, y, -0.6, { ...quiet, mat: 'shade' }, 14)
}

/** The back wall of every bay: a wide window between two piers, frames, a sill and a blind. */
export function backWall(k: Kit, level: number) {
  const z = BACK_Z - WALL_T / 2
  for (let bay = 0; bay < BAYS; bay++) {
    const x0 = bayX0(bay)
    const cx = bayCentre(bay)
    const w0 = cx - WINDOW_HALF
    const w1 = cx + WINDOW_HALF
    k.box(BAY_WIDTH, SILL, WALL_T, PLASTER, cx, SILL / 2, z)
    k.box(BAY_WIDTH, CEILING - HEAD, WALL_T, PLASTER, cx, (HEAD + CEILING) / 2, z)
    for (const [a, b] of [[x0, w0], [w1, x0 + BAY_WIDTH]]) k.box(b - a, HEAD - SILL, WALL_T, PLASTER, (a + b) / 2, (SILL + HEAD) / 2, z)
    // Frame: outer edges, two mullions, a transom; glass; a stone sill inside.
    const h = HEAD - SILL
    const cy = (SILL + HEAD) / 2
    const fz = BACK_Z - 0.1
    k.box(2 * WINDOW_HALF, 0.07, 0.08, FRAME, cx, HEAD - 0.035, fz, { ...quiet, mat: 'glossy' })
    k.box(2 * WINDOW_HALF, 0.07, 0.08, FRAME, cx, SILL + 0.035, fz, { ...quiet, mat: 'glossy' })
    for (const x of [w0 + 0.035, w1 - 0.035, cx - 0.77, cx + 0.77]) k.box(0.06, h, 0.08, FRAME, x, cy, fz, { ...quiet, mat: 'glossy' })
    k.box(2 * WINDOW_HALF, 0.05, 0.07, FRAME, cx, SILL + h * 0.72, fz, { ...quiet, mat: 'glossy' })
    k.box(2 * WINDOW_HALF, h, 0.01, GLASS, cx, cy, BACK_Z - 0.13, { ...quiet, mat: 'glass' })
    k.box(2 * WINDOW_HALF + 0.12, 0.04, 0.3, '#e9e3d8', cx, SILL + 0.02, BACK_Z + 0.03, quiet)
    // A roller blind, half drawn in some rooms.
    const drop = ((bay * 7 + level * 3) % 5) * 0.12
    k.box(2 * WINDOW_HALF - 0.1, 0.1, 0.1, '#f2ede4', cx, HEAD - 0.12, BACK_Z + 0.04, quiet)
    if (drop > 0) k.box(2 * WINDOW_HALF - 0.16, drop, 0.012, '#f3ead9', cx, HEAD - 0.17 - drop / 2, BACK_Z + 0.06, quiet)
  }
  // Skirting along the back.
  k.box(2 * HALF_WIDTH, 0.1, 0.03, C.walnut, 0, 0.05, BACK_Z + 0.015, quiet)
}

/** Outer side walls and the corner columns of the front. */
export function sides(k: Kit, roof: boolean) {
  const W = HALF_WIDTH
  const depth = FRONT_Z - BACK_Z + WALL_T
  const cz = (FRONT_Z + BACK_Z - WALL_T) / 2
  for (const s of [-1, 1]) {
    if (!roof) {
      k.box(WALL_T, CEILING, depth, CLADDING, s * (W + WALL_T / 2), CEILING / 2, cz)
      k.box(0.03, 0.1, FRONT_Z - BACK_Z, C.walnut, s * (W - 0.015), 0.05, (FRONT_Z + BACK_Z) / 2, quiet)
    }
    const h = roof ? 1.1 : FLOOR_HEIGHT
    k.box(0.55, h, 0.55, CLADDING, s * (W + 0.05), h / 2 - SLAB, FRONT_Z - 0.12)
  }
}

/** Partitions (a plaster base, glass above) and glass fronts with their doors. */
export function partitions(k: Kit, walls: Wall[], doors: Point[]) {
  for (const w of walls) {
    const cx = (w.x0 + w.x1) / 2
    const cz = (w.z0 + w.z1) / 2
    const sx = w.x1 - w.x0
    const sz = w.z1 - w.z0
    const alongX = sx > sz
    const len = alongX ? sx : sz
    if (w.kind === 'solid') continue // the lift core draws itself
    const base = w.kind === 'partition' ? PARTITION_BASE : 0.06
    if (w.kind === 'partition') {
      k.box(sx, base, sz, PLASTER, cx, base / 2, cz)
      k.box(sx + (alongX ? 0 : 0.05), 0.04, sz + (alongX ? 0.05 : 0), C.oak, cx, base + 0.02, cz, quiet)
    } else {
      k.box(sx, base, sz, ALU, cx, base / 2, cz, { ...quiet, mat: 'glossy' })
    }
    const top = CEILING - base
    k.box(alongX ? sx : 0.02, top, alongX ? 0.02 : sz, GLASS, cx, base + top / 2, cz, { ...quiet, mat: 'glass' })
    k.box(alongX ? sx : 0.07, 0.05, alongX ? 0.07 : sz, ALU, cx, CEILING - 0.025, cz, { ...quiet, mat: 'glossy' })
    const n = Math.max(1, Math.round(len / 1.2))
    for (let i = 1; i < n; i++) {
      const t = (alongX ? w.x0 : w.z0) + (len * i) / n
      k.box(0.04, top, 0.04, ALU, alongX ? t : cx, base + top / 2, alongX ? cz : t, { ...quiet, mat: 'glossy' })
    }
  }
  for (const d of doors) door(k, d)
}

/** Door frame in a glass front, the glass door swung open into the room, a transom above. */
function door(k: Kit, d: Point) {
  const half = DOOR_WIDTH / 2
  const z = d.z
  for (const s of [-1, 1]) k.box(0.07, CEILING, 0.1, FRAME, d.x + s * half, CEILING / 2, z, { ...quiet, mat: 'glossy' })
  k.box(DOOR_WIDTH, 0.08, 0.1, FRAME, d.x, 2.3, z, { ...quiet, mat: 'glossy' })
  k.box(DOOR_WIDTH, CEILING - 2.34, 0.02, GLASS, d.x, (2.34 + CEILING) / 2, z, { ...quiet, mat: 'glass' })
  const leaf = k.at(d.x - half + 0.04, z, Math.PI / 2)
  k.box(0.6, 2.2, 0.02, GLASS, 0.3, 1.12, 0, { parent: leaf, ...quiet, mat: 'glass' })
  k.box(0.6, 0.05, 0.04, FRAME, 0.3, 0.03, 0, { parent: leaf, ...quiet, mat: 'glossy' })
  k.box(0.03, 0.8, 0.03, ALU, 0.52, 1.05, 0.05, { parent: leaf, ...quiet, mat: 'glossy' })
}

/** The lift core: two steel doors, floor indicators, the floor's name between them. */
export function core(k: Kit, level: number, roof: boolean) {
  const height = roof ? PENTHOUSE : CEILING
  const depth = CORE_BACK - BACK_Z
  const cz = (BACK_Z + CORE_BACK) / 2
  k.box(CORE_WIDTH, height, depth, STONE, 0, height / 2, cz)
  const face = CORE_BACK + 0.005
  for (let y = 0.6; y < height - 0.1; y += 0.6) k.box(CORE_WIDTH, 0.012, 0.01, '#c4b59d', 0, y, face, quiet)
  for (const x of [-1.5, 1.5]) {
    k.box(1.34, 2.42, 0.05, FRAME, x, 1.21, face + 0.02, { mat: 'glossy', shadow: false })
    k.box(1.12, 2.26, 0.04, '#c6ccd3', x, 1.13, face + 0.045, { mat: 'glossy', shadow: false })
    k.box(0.012, 2.26, 0.05, '#7d848c', x, 1.13, face + 0.05, quiet)
    // Indicator with the floor and an arrow above each door.
    k.box(0.46, 0.16, 0.03, '#1b2027', x, 2.62, face + 0.02, { mat: 'glossy', shadow: false })
    k.box(0.1, 0.06, 0.012, '#ffb84d', x - 0.1, 2.62, face + 0.04, quiet)
    k.box(0.12, 0.06, 0.012, '#ffb84d', x + 0.08, 2.62, face + 0.04, quiet)
    // Call buttons on the outer side.
    const bx = x + Math.sign(x) * 0.88
    k.box(0.12, 0.26, 0.02, ALU, bx, 1.15, face + 0.015, { mat: 'glossy', shadow: false })
    for (const by of [1.08, 1.22]) k.cyl(0.025, 0.025, 0.02, '#f2efe8', bx, by, face + 0.03, { rx: Math.PI / 2, mat: 'glossy', shadow: false }, 10)
  }
  // The floor's name on a slate plaque between the doors.
  k.box(0.66, 0.66, 0.03, '#2f3a40', 0, 1.75, face + 0.02, quiet)
  k.print(0.6, 0.6, floorSignRect(roof ? FLOOR_SIGNS - 1 : Math.min(level, FLOOR_SIGNS - 2)), 0, 1.75, face + 0.04)
  if (roof) {
    // Roof of the lift housing, its parapet and the company's lit sign.
    k.box(CORE_WIDTH + 0.2, 0.15, depth + 0.2, '#b9b1a4', 0, PENTHOUSE + 0.075, cz, quiet)
    for (const x of [-2.2, 2.2]) k.box(0.06, 1.3, 0.06, FRAME, x, PENTHOUSE + 0.8, CORE_BACK - 0.35, { mat: 'glossy' })
    k.box(4.7, 1.62, 0.08, '#1f3a4a', 0, PENTHOUSE + 1.25, CORE_BACK - 0.33, { mat: 'glossy' })
    k.print(4.5, 1.5, DECOR.logo, 0, PENTHOUSE + 1.25, CORE_BACK - 0.285, { mat: 'decorGlow' })
  }
}

/** Front edge: a glass shop front with a revolving door on the ground floor, balustrades above. */
export function front(k: Kit, out: LevelOut, level: number, roof: boolean) {
  const W = HALF_WIDTH
  const z = FRONT_Z - 0.04
  if (level === 0) {
    const gap: [number, number] = [-11.3, -9.1]
    for (const [a, b] of [[-W, gap[0]], [gap[1], W]]) {
      k.box(b - a, CEILING - 0.1, 0.02, GLASS, (a + b) / 2, (CEILING - 0.1) / 2 + 0.05, z, { ...quiet, mat: 'glass' })
      k.box(b - a, 0.08, 0.08, FRAME, (a + b) / 2, 0.04, z, { ...quiet, mat: 'glossy' })
      for (let x = a; x <= b + 1e-6; x += (b - a) / Math.max(1, Math.round((b - a) / 1.8))) {
        k.box(0.06, CEILING, 0.1, FRAME, x, CEILING / 2, z, { ...quiet, mat: 'glossy' })
      }
    }
    k.box(2 * W, 0.12, 0.12, FRAME, 0, CEILING - 0.06, z, { ...quiet, mat: 'glossy' })
    revolvingDoor(k, -10.2, FRONT_Z + 0.15)
    // Canopy over the entrance with the company's sign on top.
    const cz = FRONT_Z + 1.1
    k.box(4.6, 0.16, 2.3, FASCIA, -10.2, 3.25, cz, { mat: 'glossy' })
    k.box(4.6, 0.04, 2.3, ALU, -10.2, 3.15, cz, { ...quiet, mat: 'glossy' })
    for (const s of [-1, 1]) k.cyl(0.05, 0.05, 3.2, FRAME, -10.2 + s * 2.1, 1.6, cz + 1.0, { mat: 'glossy' }, 8)
    k.print(2.4, 0.8, DECOR.logo, -10.2, 3.75, cz + 1.0, { mat: 'decorGlow' })
    for (const s of [-1, 1]) out.lampGlows.push(new Vector3(-10.2 + s * 1.2, 3.05, cz))
    return
  }
  // A glass balustrade along the open front (and round the roof, above a parapet).
  const height = 1.05
  const base = roof ? 0.35 : 0
  if (roof) {
    k.box(2 * W + 0.5, base, 0.3, CLADDING, 0, base / 2, FRONT_Z - 0.05)
    for (const s of [-1, 1]) k.box(0.3, 1.1, FRONT_Z - BACK_Z + WALL_T, CLADDING, s * (W + 0.1), 0.55, (FRONT_Z + BACK_Z - WALL_T) / 2)
    k.box(2 * W + 0.5, 1.1, 0.3, CLADDING, 0, 0.55, BACK_Z - 0.1)
    for (const s of [-1, 1]) k.box(0.36, 0.05, FRONT_Z - BACK_Z + WALL_T, ALU, s * (W + 0.1), 1.12, (FRONT_Z + BACK_Z - WALL_T) / 2, { ...quiet, mat: 'glossy' })
    k.box(2 * W + 0.5, 0.05, 0.36, ALU, 0, 1.12, BACK_Z - 0.1, { ...quiet, mat: 'glossy' })
  }
  k.box(2 * W, height - 0.08, 0.02, GLASS, 0, base + (height - 0.08) / 2, z, { ...quiet, mat: 'glass' })
  k.box(2 * W, 0.05, 0.08, ALU, 0, base + height, z, { mat: 'glossy', shadow: false })
  for (let x = -W + 0.6; x < W; x += 1.8) k.box(0.04, height, 0.04, ALU, x, base + height / 2, z, { ...quiet, mat: 'glossy' })
}

function revolvingDoor(k: Kit, x: number, z: number) {
  const g = k.at(x, z)
  const r = 0.95
  const h = 2.4
  for (const s of [-1, 1]) {
    k.add(new CylinderGeometry(r, r, h, 16, 1, true, s > 0 ? 0.55 : Math.PI + 0.55, Math.PI - 1.1), GLASS, 0, h / 2, 0, { parent: g, ...quiet, mat: 'glass' })
  }
  k.cyl(r + 0.05, r + 0.05, 0.22, FRAME, 0, h + 0.11, 0, { parent: g, mat: 'glossy' }, 20)
  k.cyl(r + 0.05, r + 0.05, 0.03, ALU, 0, 0.015, 0, { parent: g, ...quiet, mat: 'glossy' }, 20)
  for (let i = 0; i < 4; i++) {
    const wing = k.at(0, 0, (i / 4) * Math.PI * 2 + 0.4, 0, g)
    k.box(r - 0.05, h - 0.1, 0.02, GLASS, (r - 0.05) / 2, h / 2, 0, { parent: wing, ...quiet, mat: 'glass' })
    k.box(0.03, h - 0.1, 0.04, ALU, r - 0.08, h / 2, 0, { parent: wing, ...quiet, mat: 'glossy' })
  }
  k.cyl(0.05, 0.05, h, ALU, 0, h / 2, 0, { parent: g, ...quiet, mat: 'glossy' }, 8)
}

/** A board hanging from the ceiling over the front of an open shared area. */
export function hangingSign(k: Kit, rect: Rect, x: number) {
  const g = k.at(x, ROOM_FRONT_Z - 0.1, 0, 2.7)
  k.print(1.4, 0.35, rect, 0, 0, 0.025, { parent: g })
  k.box(1.46, 0.41, 0.04, C.darkWood, 0, 0, 0, { parent: g, shadow: false })
  for (const s of [-1, 1]) k.cyl(0.006, 0.006, CEILING - 2.9, '#3a3330', s * 0.6, (CEILING - 2.9) / 2 + 0.2, 0, { parent: g, shadow: false }, 4)
}

/** Name plate over a door in a glass front. */
export function doorSign(k: Kit, rect: Rect, d: Point, w = 1.9, h = 0.48) {
  const g = k.at(d.x, d.z + 0.07, 0, 2.78)
  k.box(w + 0.06, h + 0.06, 0.04, C.darkWood, 0, 0, 0, { parent: g, shadow: false })
  k.print(w, h, rect, 0, 0, 0.025, { parent: g })
}
