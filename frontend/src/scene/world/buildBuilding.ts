import { CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, Group, Mesh, type Object3D, PlaneGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type BufferGeometry, ConeGeometry } from 'three'
import {
  type Building,
  CORRIDOR_HALF,
  FRONT_WALL_HEIGHT,
  HALF_DEPTH,
  OUTER_WALL_HEIGHT,
  PLAZA_WIDTH,
  type RoomLayout,
} from '../../domain/building'
import { bakeStatic } from './bakeStatic'
import { ATLAS, departmentSignRect } from './atlas'
import { BOOK_COLORS, C, Kit, type WorldMaterials, monstera, mug, poster, sign, smallPlant, tallPlant } from './kit'

// The office building around the agents: department rooms on both sides of a central plaza (café
// and games at the back, lounge and ping-pong at the front), a corridor across. Dollhouse: no roof,
// low partitions and a low front wall, so the camera sees every desk from above and in front.
// Everything static is merged per material at the end; only the café clock hands move.

export const SILL = 0.9
export const LINTEL = 2.4
const WALL = '#efe4d3'
const WALL_BACK = '#e8dccb'

export interface BuiltBuilding {
  root: Group
  geometries: BufferGeometry[]
  hourHand: Object3D
  minuteHand: Object3D
  bulbs: Vector3[]
  lampGlows: Vector3[]
  loungeLamp: Vector3
  cafeLamp: Vector3
}

export interface DepartmentLook {
  id: string
  color: string
}

const softly = (color: string, k: number) => `#${new Color(color).lerp(new Color(C.cream), k).getHexString()}`

/** The tall outer walls: windows on the back wall, one per room and two per wing. */
function shell(k: Kit, b: Building) {
  const { x0: west, x1: east } = b.bounds
  const H = HALF_DEPTH
  const T = 0.25
  const top = OUTER_WALL_HEIGHT

  // A window per back room (filled or not) and two in the plaza.
  const P = PLAZA_WIDTH / 2
  const windows: [number, number][] = [[-P + 1.9, -0.9], [0.9, P - 1.9]]
  for (let x = west; x < -P - 0.1; x += 6.4) windows.push([x + 1.9, x + 4.5])
  for (let x = P; x < east - 0.1; x += 6.4) windows.push([x + 1.9, x + 4.5])
  windows.sort((a, z) => a[0] - z[0])

  const z = -H - T / 2 + 0.06
  k.box(east - west, SILL, T, WALL_BACK, 0, SILL / 2, z)
  k.box(east - west, top - LINTEL, T, WALL_BACK, 0, (LINTEL + top) / 2, z)
  const edges = [west, ...windows.flat(), east]
  for (let i = 0; i < edges.length; i += 2) {
    const [a, c] = [edges[i], edges[i + 1]]
    if (c - a > 0.01) k.box(c - a, LINTEL - SILL, T, WALL_BACK, (a + c) / 2, (SILL + LINTEL) / 2, z)
  }
  for (const [a, c] of windows) {
    const w = c - a
    const cx = (a + c) / 2
    const cy = (SILL + LINTEL) / 2
    const h = LINTEL - SILL
    k.box(w + 0.2, 0.06, T + 0.16, C.oak, cx, SILL + 0.03, z + 0.06, { shadow: false })
    k.box(w, 0.07, 0.07, C.white, cx, LINTEL - 0.035, z, { shadow: false })
    k.box(0.07, h, 0.07, C.white, a + 0.035, cy, z, { shadow: false })
    k.box(0.07, h, 0.07, C.white, c - 0.035, cy, z, { shadow: false })
    k.box(0.05, h, 0.05, C.white, cx, cy, z, { shadow: false })
    k.box(w, 0.05, 0.05, C.white, cx, SILL + h * 0.62, z, { shadow: false })
  }
  // Coping along the top so the walls read as solid from above.
  k.box(east - west + 0.5, 0.08, T + 0.1, C.walnut, 0, top + 0.04, z, { shadow: false })
  for (const side of [-1, 1]) {
    const x = side * (east + T / 2 - 0.06)
    k.box(T, top, 2 * H + T, WALL, x, top / 2, 0)
    k.box(T + 0.1, 0.08, 2 * H + T + 0.2, C.walnut, x, top + 0.04, 0, { shadow: false })
    k.box(0.05, 0.12, 2 * H, C.walnut, x - side * (T / 2 + 0.02), 0.06, 0, { shadow: false })
  }
  k.box(east - west, 0.12, 0.05, C.walnut, 0, 0.06, -H + 0.02, { shadow: false })
}

/** Partitions and the low front wall: plaster with an oak cap; the front wall is a long planter. */
function partitions(k: Kit, b: Building) {
  for (const w of b.walls) {
    if (w.height >= OUTER_WALL_HEIGHT) continue
    const cx = (w.x0 + w.x1) / 2
    const cz = (w.z0 + w.z1) / 2
    const sx = w.x1 - w.x0
    const sz = w.z1 - w.z0
    if (w.height === FRONT_WALL_HEIGHT) {
      k.box(sx, w.height, 0.34, C.oak, cx, w.height / 2, cz + 0.11)
      k.box(sx - 0.1, 0.03, 0.26, '#4a3426', cx, w.height + 0.005, cz + 0.11, { shadow: false })
      continue
    }
    k.box(sx, w.height, sz, WALL, cx, w.height / 2, cz)
    k.box(sx + 0.04, 0.05, sz + 0.04, C.oak, cx, w.height + 0.025, cz, { shadow: false })
  }
  // Greenery along the front planter, leaving the door gaps alone.
  const front = b.walls.filter((w) => w.height === FRONT_WALL_HEIGHT)
  let i = 0
  for (const w of front) {
    for (let x = w.x0 + 0.4; x < w.x1 - 0.3; x += 0.9) {
      const z = (w.z0 + w.z1) / 2 + 0.11
      k.ball(0.17, i % 3 === 0 ? C.leafDark : C.leaf, x, FRONT_WALL_HEIGHT + 0.1, z, { s: [1.2, 0.7, 0.9] }, 7)
      if (i % 2 === 0) k.ball(0.045, i % 4 === 0 ? '#f2f0ea' : '#d8343a', x + 0.08, FRONT_WALL_HEIGHT + 0.22, z + 0.05, { shadow: false }, 5)
      i++
    }
  }
}

function floors(k: Kit, b: Building, looks: Map<string, string>) {
  const { x0, x1 } = b.bounds
  k.add(new PlaneGeometry(x1 - x0, 2 * HALF_DEPTH), '#ffffff', 0, 0, 0, { rx: -Math.PI / 2, mat: 'floor', shadow: false })
  // Each room's own carpet, a soft version of the department colour.
  for (const room of b.rooms) {
    const r = room.bounds
    const color = softly(looks.get(room.departmentId) ?? C.sage, 0.62)
    k.add(new PlaneGeometry(r.x1 - r.x0 - 0.7, r.z1 - r.z0 - 0.7), color, (r.x0 + r.x1) / 2, 0.006, (r.z0 + r.z1) / 2, { rx: -Math.PI / 2, shadow: false })
  }
  // Corridor runner with a border.
  const c = b.corridor
  k.add(new PlaneGeometry(c.x1 - c.x0, 1.7), '#8f5a43', 0, 0.006, 0, { rx: -Math.PI / 2, shadow: false })
  k.add(new PlaneGeometry(c.x1 - c.x0 - 0.2, 1.45), '#c98a6b', 0, 0.008, 0, { rx: -Math.PI / 2, shadow: false })
  // Outside: lawn, a pavement in front and a few trees.
  k.add(new PlaneGeometry(200, 140), '#9db58a', 0, -0.03, 0, { rx: -Math.PI / 2, mat: 'surface', shadow: false })
  k.add(new PlaneGeometry(x1 - x0 + 6, 3.2), '#d9d0c2', 0, -0.02, HALF_DEPTH + 2, { rx: -Math.PI / 2, mat: 'surface', shadow: false })
  // Trees are outdoors: unlit and tinted with the ground, so they darken at night.
  const outdoors = { mat: 'surface' as const, shadow: false }
  for (let x = x0 - 3; x <= x1 + 3; x += 8.5) {
    const t = k.at(x, HALF_DEPTH + 7.5)
    k.cyl(0.09, 0.13, 1.6, '#6b4a33', 0, 0.8, 0, { parent: t, ...outdoors }, 7)
    k.ball(0.95, '#7fb06a', 0, 2.1, 0, { parent: t, ...outdoors }, 10)
    k.ball(0.6, '#a2cc85', 0.45, 2.55, 0.25, { parent: t, ...outdoors }, 8)
    k.ball(0.55, '#5f8f52', -0.5, 1.75, -0.2, { parent: t, ...outdoors }, 8)
  }
}

/** One workstation: desk, laptop, lamp, chair; a cardboard box marks a desk waiting for its agent. */
function desk(k: Kit, out: BuiltBuilding, x: number, z: number, color: string, seed: number, planned: boolean) {
  const d = k.at(x, z)
  const top = 0.72
  k.box(1.08, 0.05, 0.64, C.oak, 0, top, 0, { parent: d })
  for (const s of [-1, 1]) k.box(0.04, top - 0.03, 0.56, C.charcoal, s * 0.5, (top - 0.03) / 2, 0, { parent: d, shadow: false })
  k.box(0.96, 0.18, 0.02, C.walnut, 0, top - 0.14, 0.25, { parent: d, shadow: false }) // modesty panel

  if (planned) {
    k.box(0.42, 0.3, 0.34, '#c9a26b', -0.1, top + 0.17, 0.02, { parent: d, ry: 0.2 })
    k.box(0.44, 0.02, 0.1, '#e3c48f', -0.1, top + 0.33, 0.02, { parent: d, ry: 0.2, shadow: false })
  } else {
    // Laptop, lid towards the agent so its back faces the camera and never hides the face.
    k.box(0.36, 0.02, 0.25, '#c6c9cf', 0, top + 0.035, -0.02, { parent: d, mat: 'glossy', shadow: false })
    k.box(0.36, 0.24, 0.015, '#c6c9cf', 0, top + 0.15, 0.11, { parent: d, mat: 'glossy', rx: -0.25 })
    k.ball(0.025, color, 0, top + 0.16, 0.125, { parent: d, mat: 'glossy', shadow: false }, 6)
    mug(k, d, -0.38, top + 0.025, -0.12, BOOK_COLORS[seed % BOOK_COLORS.length], seed)
    if (seed % 3 === 0) smallPlant(k, -0.36, top + 0.025, 0.16, 0.42, seed % 2 ? 'succulent' : 'bush')
    else if (seed % 3 === 1) {
      for (let i = 0; i < 3; i++) k.box(0.22, 0.04, 0.16, BOOK_COLORS[(seed + i * 3) % BOOK_COLORS.length], -0.34, top + 0.045 + i * 0.04, 0.14, { parent: d, ry: i * 0.2, shadow: false })
    }
  }
  // Desk lamp: glows at night.
  const lamp = k.at(0.42, 0.18, -0.6, top + 0.025, d)
  k.cyl(0.06, 0.07, 0.02, C.charcoal, 0, 0.01, 0, { parent: lamp, shadow: false }, 10)
  k.cyl(0.01, 0.01, 0.3, C.charcoal, 0, 0.16, 0, { parent: lamp, rz: 0.2, shadow: false }, 5)
  k.add(new ConeGeometry(0.08, 0.1, 12, 1, true), '#ffffff', -0.04, 0.32, 0, { parent: lamp, mat: 'shade', shadow: false })
  out.lampGlows.push(new Vector3(x + 0.38, top + 0.3, z + 0.18))

  // Office chair behind the desk, in the department colour.
  const ch = k.at(x, z - 0.55)
  k.cyl(0.21, 0.21, 0.06, color, 0, 0.33, 0, { parent: ch }, 14)
  k.soft(0.4, 0.34, 0.06, 0.03, color, 0, 0.55, -0.21, { parent: ch, rx: 0.08 })
  k.cyl(0.025, 0.025, 0.28, C.charcoal, 0, 0.17, 0, { parent: ch, shadow: false }, 6)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    k.box(0.04, 0.03, 0.22, C.charcoal, Math.sin(a) * 0.1, 0.03, Math.cos(a) * 0.1, { parent: ch, ry: a, shadow: false })
  }
}

function room(k: Kit, out: BuiltBuilding, b: Building, r: RoomLayout, color: string, signIndex: number) {
  const { x0, x1, z0, z1 } = r.bounds
  const cx = (x0 + x1) / 2
  let seed = r.index * 7
  for (const d of Object.values(b.desks)) if (d.departmentId === r.departmentId) desk(k, out, d.x, d.z, color, seed++, false)
  for (const d of b.freeDesks) if (d.departmentId === r.departmentId) desk(k, out, d.x, d.z, color, seed++, true)

  // Plants in the corners away from the door; a poster between the windows of back rooms.
  if (r.row === 'back') {
    tallPlant(k, x0 + 0.45, z0 + 0.5, 0.62)
    smallPlant(k, x1 - 0.4, z1 - 0.4, 0, 0.95)
    poster(k, r.index % 2 ? ATLAS.posterLeaf : ATLAS.posterSunset, 0.62, 0.92, cx + 2.25, 1.75, z0 + 0.03)
  } else {
    tallPlant(k, x1 - 0.45, z1 - 0.55, 0.6)
    smallPlant(k, x0 + 0.4, z0 + 0.4, 0, 0.95)
  }
  // Name sign facing the camera: on posts over the corridor wall, or on the front planter.
  if (signIndex >= 0) {
    const g = k.at(r.sign.x, r.sign.z + (r.row === 'back' ? 0.08 : 0.32), 0, r.row === 'back' ? 1.45 : FRONT_WALL_HEIGHT + 0.42)
    k.print(1.9, 0.48, departmentSignRect(signIndex), 0, 0, 0.03, { parent: g })
    k.box(1.96, 0.54, 0.04, C.darkWood, 0, 0, 0.005, { parent: g, shadow: false })
    for (const s of [-1, 1]) k.box(0.05, r.row === 'back' ? 0.45 : 0.4, 0.05, C.darkWood, s * 0.8, -0.45, 0, { parent: g, shadow: false })
  }
}

function cafe(k: Kit, out: BuiltBuilding) {
  const H = HALF_DEPTH
  const P = PLAZA_WIDTH / 2
  // Counter against the back wall, under the left window (local frame: z out of the wall).
  const counter = k.at((-P + 0.3 - 1.2) / 2, -H + 0.4)
  const len = P - 0.3 - 1.2
  k.box(len, 0.9, 0.8, C.sage, 0, 0.45, 0, { parent: counter })
  k.box(len + 0.1, 0.06, 0.9, C.cream, 0, 0.93, 0.03, { parent: counter, mat: 'glossy' })
  for (const x of [-1.1, 0, 1.1]) {
    k.box(1.0, 0.7, 0.01, '#8ea98a', x, 0.45, 0.405, { parent: counter, shadow: false })
    k.box(0.25, 0.03, 0.03, C.metal, x, 0.72, 0.42, { parent: counter, mat: 'glossy', shadow: false })
  }
  k.soft(0.45, 0.5, 0.42, 0.04, '#b9473d', -1.2, 1.21, -0.05, { parent: counter, mat: 'glossy' })
  k.box(0.3, 0.03, 0.2, C.metal, -1.2, 1.0, 0.12, { parent: counter, mat: 'glossy', shadow: false })
  mug(k, counter, -0.85, 0.96, 0.15, C.white)
  mug(k, counter, -0.65, 0.96, 0.18, C.terracotta, 1)
  k.cyl(0.11, 0.14, 0.24, '#7fbfae', -0.1, 1.08, -0.05, { parent: counter, mat: 'glossy' }, 14)
  k.add(new SphereGeometry(0.22, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), C.cream, 0.6, 1.18, 0, { parent: counter, mat: 'glossy' })
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    k.ball(0.075, C.orange, 0.6 + Math.cos(a) * 0.1, 1.08 + (i % 2) * 0.05, Math.sin(a) * 0.1, { parent: counter, shadow: false }, 8)
  }
  for (let i = 0; i < 4; i++) {
    k.cyl(0.07, 0.07, 0.2 + (i % 2) * 0.06, '#d8e6e3', 1.0 + i * 0.2, 1.06 + (i % 2) * 0.03, -0.2, { parent: counter, mat: 'glossy', shadow: false }, 10)
  }

  // Retro fridge on the pier between the windows.
  const fridge = k.at(-0.5, -H + 0.45)
  k.soft(0.8, 1.9, 0.78, 0.12, '#a9d6c4', 0, 0.95, 0, { parent: fridge, mat: 'glossy' })
  k.box(0.04, 0.35, 0.04, C.metal, 0.25, 1.5, 0.41, { parent: fridge, mat: 'glossy', shadow: false })
  smallPlant(k, -0.5, 1.9, -H + 0.45, 0.6)

  // Two bistro tables, each with a little lamp.
  for (const [t, tx] of [-3.6, -1.3].entries()) {
    const tz = -4.3
    const table = k.at(tx, tz)
    k.cyl(0.45, 0.45, 0.05, C.white, 0, 0.7, 0, { parent: table, mat: 'glossy' }, 24)
    k.cyl(0.04, 0.04, 0.66, C.charcoal, 0, 0.35, 0, { parent: table }, 8)
    k.cyl(0.24, 0.26, 0.03, C.charcoal, 0, 0.015, 0, { parent: table, shadow: false }, 14)
    mug(k, table, 0.2, 0.725, 0.12, t ? C.teal : C.terracotta)
    k.cyl(0.03, 0.05, 0.2, C.walnut, -0.15, 0.82, -0.05, { parent: table, shadow: false }, 8)
    k.add(new ConeGeometry(0.11, 0.12, 14, 1, true), '#ffffff', -0.15, 0.96, -0.05, { parent: table, mat: 'shade', shadow: false })
    out.lampGlows.push(new Vector3(tx - 0.15, 0.95, tz - 0.05))
    for (const side of [-1, 1]) {
      const chair = k.at(tx, tz + side * 0.78, side < 0 ? 0 : Math.PI)
      k.cyl(0.2, 0.2, 0.05, C.oak, 0, 0.36, 0, { parent: chair }, 14)
      k.soft(0.4, 0.34, 0.05, 0.02, C.oak, 0, 0.58, -0.19, { parent: chair })
      for (const [lx, lz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) {
        k.cyl(0.016, 0.014, 0.35, C.charcoal, lx, 0.175, lz, { parent: chair, shadow: false }, 5)
      }
    }
  }
  out.cafeLamp.set(-2.4, 2.0, -4.3)

  // Water cooler by the corridor: the place for a chat.
  const cooler = k.at(-0.1, -2.35)
  k.box(0.34, 0.9, 0.34, C.white, 0, 0.45, 0, { parent: cooler, mat: 'glossy' })
  k.cyl(0.15, 0.15, 0.42, '#9fd3ec', 0, 1.13, 0, { parent: cooler, mat: 'glossy' }, 14)
  k.ball(0.15, '#9fd3ec', 0, 1.34, 0, { parent: cooler, mat: 'glossy', s: [1, 0.4, 1] }, 12)
  tallPlant(k, -P + 0.45, -2.1, 0.7)

  // Wall clock and sign on the pier left of the windows.
  const pier = -P + 0.95
  const clock = k.at(pier, -H + 0.08, 0, 1.62)
  k.add(new CircleGeometry(0.34, 40), '#ffffff', 0, 0, 0.02, { parent: clock, mat: 'prints', atlas: ATLAS.clock, shadow: false })
  k.add(new TorusGeometry(0.35, 0.03, 8, 40), C.walnut, 0, 0, 0.02, { parent: clock, shadow: false })
  out.hourHand.position.set(0, 0, 0.04)
  out.minuteHand.position.set(0, 0, 0.05)
  clock.add(out.hourHand, out.minuteHand)
  k.box(0.04, 0.19, 0.012, C.charcoal, 0, 0.075, 0, { parent: out.hourHand, shadow: false })
  k.box(0.026, 0.28, 0.012, C.charcoal, 0, 0.12, 0, { parent: out.minuteHand, shadow: false })
  sign(k, ATLAS.signCafe, -2.95, 2.72, -H + 0.08)
}

function leisure(k: Kit, out: BuiltBuilding) {
  const H = HALF_DEPTH
  const P = PLAZA_WIDTH / 2
  const games = { x: 2.6, z: -4.1 }
  k.print(3.6, 3.6, ATLAS.rugPlay, games.x, 0.012, games.z - 0.2, { rx: -Math.PI / 2 })

  for (const [i, x] of [3.55, 4.45].entries()) {
    const arcade = k.at(x, -H + 0.42)
    k.box(0.8, 1.8, 0.75, i ? '#5a2c5a' : '#2c2f5a', 0, 0.9, 0, { parent: arcade })
    k.box(0.82, 0.05, 0.4, i ? '#4ee6a8' : '#ff5c8a', 0, 0.95, 0.36, { parent: arcade, rx: 0.3, shadow: false })
    k.print(0.62, 0.5, ATLAS.arcadeScreen, 0, 1.28, 0.38, { parent: arcade, mat: 'screen', rx: -0.18 })
    k.print(0.78, 0.22, ATLAS.arcadeMarquee, 0, 1.68, 0.38, { parent: arcade, mat: 'screen' })
    for (const [bx, color] of [[-0.18, '#ffd166'], [0, '#4ee6a8'], [0.15, '#5cc8ff']] as const) {
      k.cyl(0.03, 0.03, 0.03, color, bx, 1.02, 0.47, { parent: arcade, mat: 'glossy', rx: 0.3, shadow: false }, 8)
    }
    out.lampGlows.push(new Vector3(x, 1.3, -H + 0.9))
  }
  const table = k.at(games.x, games.z)
  k.cyl(0.52, 0.52, 0.05, C.oak, 0, 0.32, 0, { parent: table }, 22)
  k.cyl(0.08, 0.12, 0.3, C.walnut, 0, 0.15, 0, { parent: table }, 8)
  k.print(0.48, 0.48, ATLAS.boardGame, 0, 0.348, 0, { parent: table, rx: -Math.PI / 2, ry: 0.3 })
  mug(k, table, 0.36, 0.345, 0.2, C.mustard, 1)
  tallPlant(k, P - 0.45, -2.1, 0.7)
  // Dartboard on the pier between the plaza windows.
  const dart = k.at(0.45, -H + 0.08, 0, 1.6)
  k.cyl(0.3, 0.3, 0.05, C.darkWood, 0, 0, 0.02, { parent: dart, rx: Math.PI / 2, shadow: false }, 28)
  k.add(new CircleGeometry(0.26, 36), '#ffffff', 0, 0, 0.05, { parent: dart, mat: 'prints', atlas: ATLAS.dartboard, shadow: false })
  sign(k, ATLAS.signOcio, 2.95, 2.72, -H + 0.08)
}

/** Beanbags where the spots are, with the cushion behind whoever sits there. */
function beanbags(k: Kit, b: Building) {
  for (const s of b.spots.filter((p) => p.kind === 'beanbag')) {
    const g = k.at(s.x, s.z, s.yaw)
    const color = s.id.endsWith('a') ? C.teal : s.id.endsWith('b') ? C.terracotta : C.mustard
    k.ball(0.42, color, 0, 0.17, -0.02, { parent: g, s: [1, 0.45, 1] }, 12)
    k.ball(0.3, color, 0, 0.32, -0.3, { parent: g, s: [1.2, 0.95, 0.6] }, 10)
  }
}

function lounge(k: Kit, out: BuiltBuilding) {
  const P = PLAZA_WIDTH / 2
  const lx = -2.35
  const lz = 2.75
  k.print(4.6, 2.8, ATLAS.rugLounge, lx, 0.012, lz + 1.0, { rx: -Math.PI / 2 })

  const sofa = k.at(lx, lz - 0.13)
  k.soft(3.2, 0.36, 0.95, 0.08, C.terracotta, 0, 0.27, 0, { parent: sofa })
  k.soft(3.2, 0.6, 0.26, 0.1, C.terracotta, 0, 0.62, -0.36, { parent: sofa })
  for (const side of [-1, 1]) k.soft(0.26, 0.5, 0.95, 0.1, C.terracotta, side * 1.6, 0.45, 0, { parent: sofa })
  for (const side of [-1, 1]) k.soft(1.45, 0.12, 0.74, 0.06, '#d48a6e', side * 0.74, 0.5, 0.06, { parent: sofa })
  k.soft(0.44, 0.4, 0.13, 0.06, C.mustard, -1.15, 0.72, -0.2, { parent: sofa, rz: 0.15, rx: -0.25 })
  k.soft(0.44, 0.4, 0.13, 0.06, C.teal, 1.15, 0.72, -0.2, { parent: sofa, rz: -0.15, rx: -0.25 })
  k.soft(0.5, 0.06, 0.9, 0.03, C.sage, -1.6, 0.73, 0.05, { parent: sofa })

  const table = k.at(lx, lz + 1.15)
  k.cyl(0.5, 0.5, 0.05, C.oak, 0, 0.36, 0, { parent: table }, 24)
  k.cyl(0.08, 0.12, 0.34, C.walnut, 0, 0.17, 0, { parent: table }, 8)
  mug(k, table, 0.2, 0.385, 0.15, C.cream)
  mug(k, table, -0.25, 0.385, 0.18, C.teal, 2)
  smallPlant(k, 0.05, 0.385, -0.2, 0.5, 'succulent')
  for (const [side, color] of [[-1, C.mustard], [1, C.teal]] as const) {
    const chair = k.at(lx + side * 2.2, lz + 1.15, -side * Math.PI / 2)
    k.soft(0.86, 0.34, 0.78, 0.08, color, 0, 0.27, 0, { parent: chair })
    k.soft(0.86, 0.56, 0.22, 0.09, color, 0, 0.62, -0.33, { parent: chair, rx: -0.12 })
    for (const s of [-1, 1]) k.soft(0.16, 0.4, 0.74, 0.07, color, s * 0.43, 0.46, 0, { parent: chair })
  }
  // Reading lamp beside the sofa, a bookcase against the partition, plants.
  const lamp = k.at(lx - 1.95, lz - 0.45)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    k.cyl(0.018, 0.018, 1.5, C.walnut, Math.cos(a) * 0.14, 0.74, Math.sin(a) * 0.14, { parent: lamp, rz: Math.cos(a) * 0.18, rx: -Math.sin(a) * 0.18 }, 5)
  }
  k.add(new CylinderGeometry(0.22, 0.3, 0.36, 18, 1, true), '#ffffff', 0, 1.62, 0, { parent: lamp, mat: 'shade' })
  out.loungeLamp.set(lx - 1.6, 1.5, lz)
  out.lampGlows.push(new Vector3(lx - 1.95, 1.62, lz - 0.45))

  const shelf = k.at(-P + 0.25, 6.1, Math.PI / 2)
  for (let i = 0; i < 2; i++) {
    const y = 0.08 + i * 0.45
    k.box(1.6, 0.04, 0.34, C.oak, 0, y, 0, { parent: shelf })
    for (let j = 0; j < 10; j++) {
      const h = 0.22 + ((j * 53 + i) % 7) * 0.02
      k.box(0.09, h, 0.22, BOOK_COLORS[(j + i * 3) % BOOK_COLORS.length], -0.68 + j * 0.14, y + 0.02 + h / 2, 0, { parent: shelf, shadow: false })
    }
  }
  k.box(1.6, 0.04, 0.34, C.oak, 0, 0.98, 0, { parent: shelf })
  for (const s of [-1, 1]) k.box(0.05, 1.0, 0.36, C.oak, s * 0.82, 0.5, 0, { parent: shelf })
  smallPlant(k, -P + 0.25, 1.0, 5.65, 0.6)
  monstera(k, -0.55, 6.85)
  sign(k, ATLAS.signDescanso, lx, FRONT_WALL_HEIGHT + 0.4, HALF_DEPTH + 0.3)
}

function pingPong(k: Kit) {
  const P = PLAZA_WIDTH / 2
  const t = k.at(2.8, 4.4)
  const top = 0.66
  k.box(1.4, 0.05, 2.5, '#2f6f5e', 0, top, 0, { parent: t })
  for (const z of [-1.24, 1.24]) k.box(1.4, 0.003, 0.025, C.white, 0, top + 0.027, z, { parent: t, shadow: false })
  for (const x of [-0.69, 0, 0.69]) k.box(0.02, 0.003, 2.5, C.white, x, top + 0.027, 0, { parent: t, shadow: false })
  k.box(1.5, 0.14, 0.012, '#e8e8e8', 0, top + 0.1, 0, { parent: t })
  for (const [lx, lz] of [[-0.6, -1.1], [0.6, -1.1], [-0.6, 1.1], [0.6, 1.1]]) {
    k.box(0.05, top - 0.03, 0.05, C.charcoal, lx, (top - 0.03) / 2, lz, { parent: t, shadow: false })
  }
  k.ball(0.02, C.white, 0.1, top + 0.045, 0.3, { parent: t, shadow: false }, 6)

  // Bench along the partition for whoever is watching.
  const bench = k.at(P - 0.32, 4.4)
  k.box(0.5, 0.06, 2.4, C.oak, 0, 0.34, 0, { parent: bench })
  k.soft(0.42, 0.06, 2.3, 0.03, C.sage, 0, 0.39, 0, { parent: bench })
  for (const z of [-1.05, 1.05]) k.box(0.44, 0.32, 0.06, C.walnut, 0, 0.16, z, { parent: bench, shadow: false })
  smallPlant(k, P - 0.45, 0, 6.95, 1.0)
  smallPlant(k, 0.9, 0, 2.0, 0.9)
  sign(k, ATLAS.signPingPong, 2.8, FRONT_WALL_HEIGHT + 0.4, HALF_DEPTH + 0.3)
}

/** Strings of warm bulbs over the corridor, slung between slim posts at every partition. */
function stringLights(k: Kit, out: BuiltBuilding, b: Building) {
  const P = PLAZA_WIDTH / 2
  const xs: number[] = []
  for (let x = b.bounds.x0 + 6.4; x < -P - 0.1; x += 6.4) xs.push(x)
  xs.push(-P, P)
  for (let x = P + 6.4; x < b.bounds.x1 - 0.1; x += 6.4) xs.push(x)
  for (const side of [-1, 1]) {
    const z = side * (CORRIDOR_HALF + 0.08)
    for (const x of xs) k.cyl(0.03, 0.03, 2.5, C.charcoal, x, 1.25, z, { shadow: false }, 6)
    for (let i = 0; i < xs.length - 1; i++) {
      const span = xs[i + 1] - xs[i]
      const points: Vector3[] = []
      for (let s = 0; s <= 16; s++) {
        const t = s / 16
        points.push(new Vector3(xs[i] + span * t, 2.45 - Math.sin(t * Math.PI) * 0.45, z - side * Math.sin(t * Math.PI) * 0.35))
      }
      const curve = new CatmullRomCurve3(points)
      k.add(new TubeGeometry(curve, 32, 0.008, 3, false), '#3a3330', 0, 0, 0, { shadow: false })
      const bulbs = Math.round(span * 1.2)
      for (let j = 1; j < bulbs; j++) {
        const p = curve.getPoint(j / bulbs)
        p.y -= 0.05
        k.ball(0.045, '#ffffff', p.x, p.y, p.z, { mat: 'bulb', shadow: false }, 6)
        out.bulbs.push(p)
      }
    }
  }
}

/** Builds the whole floor. Geometry is merged per material; dispose `geometries` when done. */
export function buildBuilding(mats: WorldMaterials, b: Building, departments: DepartmentLook[]): BuiltBuilding {
  const root = new Group()
  root.name = 'office-building'
  const out: BuiltBuilding = {
    root,
    geometries: [],
    hourHand: new Group(),
    minuteHand: new Group(),
    bulbs: [],
    lampGlows: [],
    loungeLamp: new Vector3(),
    cafeLamp: new Vector3(),
  }
  const k = new Kit(mats, root)
  const looks = new Map(departments.map((d) => [d.id, d.color]))

  floors(k, b, looks)
  shell(k, b)
  partitions(k, b)
  for (const r of b.rooms) room(k, out, b, r, looks.get(r.departmentId) ?? C.sage, departments.findIndex((d) => d.id === r.departmentId))
  cafe(k, out)
  leisure(k, out)
  beanbags(k, b)
  lounge(k, out)
  pingPong(k)
  stringLights(k, out, b)

  out.geometries = bakeStatic(root, new Set<Object3D>([out.hourHand, out.minuteHand]))
  // Ground and carpets only receive shadows.
  root.traverse((o) => {
    if (o instanceof Mesh && o.material === mats.floor) o.castShadow = false
  })
  return out
}
