import { CatmullRomCurve3, CircleGeometry, ConeGeometry, CylinderGeometry, type Object3D, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three'
import { type Amenity, BACK_Z, type Building, CEILING, CORE_BACK, HALF_WIDTH, ROOM_FRONT_Z } from '../../domain/building'
import { ATLAS, DECOR } from './atlas'
import { BOOK_COLORS, C, type Kit, type LevelOut, monstera, mug, smallPlant, tallPlant } from './kit'
import { armchair, bistroChair, floorLamp, indoorTree, officeChair, pendant, sofa, wallShelf } from './furniture'
import { HEAD, doorSign, hangingSign, stoneTiles } from './structure'

// The shared areas, piece by piece. Every position here matches the footprints and break spots that
// domain/building.ts lays out for the same area (furnishAmenity), relative to the area's centre.

const quiet = { shadow: false }
const B = BACK_Z
const Q = Math.PI / 2

/** Where the scene keeps the animated clock hands and the lamps that light their surroundings. */
export interface AmenityOut {
  hourHand: Object3D
  minuteHand: Object3D
  /** Point lights (floor-local): the café and the lounge. */
  lamps: { level: number; at: Vector3 }[]
}

const centre = (a: Amenity) => (a.bounds.x0 + a.bounds.x1) / 2

export function amenity(k: Kit, lv: LevelOut, a: Amenity, b: Building, out: AmenityOut) {
  const cx = centre(a)
  switch (a.kind) {
    case 'lobby':
      return lobby(k, lv, cx)
    case 'cafe':
      return cafe(k, lv, cx, out)
    case 'leisure':
      return leisure(k, lv, cx, b, a.floor)
    case 'lounge':
      return lounge(k, lv, cx, out)
    case 'boardroom':
      return boardroom(k, lv, cx)
    case 'meeting':
      return meeting(k, lv, cx)
    case 'gym':
      return gym(k, cx)
    case 'terrace':
      return terrace(k, lv)
  }
}

/** Wall clock on a pier of the back wall; its hands are animated by the scene. */
function clock(k: Kit, x: number, y: number, out: AmenityOut) {
  const g = k.at(x, B + 0.02, 0, y)
  k.add(new CircleGeometry(0.3, 40), '#ffffff', 0, 0, 0.02, { parent: g, mat: 'prints', atlas: ATLAS.clock, ...quiet })
  k.add(new TorusGeometry(0.31, 0.03, 8, 40), C.walnut, 0, 0, 0.02, { parent: g, ...quiet })
  out.hourHand.position.set(0, 0, 0.04)
  out.minuteHand.position.set(0, 0, 0.05)
  g.add(out.hourHand, out.minuteHand)
  k.box(0.035, 0.17, 0.012, C.charcoal, 0, 0.07, 0, { parent: out.hourHand, ...quiet })
  k.box(0.024, 0.25, 0.012, C.charcoal, 0, 0.11, 0, { parent: out.minuteHand, ...quiet })
}

function rug(k: Kit, x: number, z: number, w: number, d: number, field: string, border: string) {
  k.box(w, 0.012, d, border, x, 0.006, z, quiet)
  k.box(w - 0.24, 0.014, d - 0.24, field, x, 0.008, z, quiet)
}

// ---------- ground floor ----------

function lobby(k: Kit, lv: LevelOut, cx: number) {
  const W = HALF_WIDTH
  stoneTiles(k, -W, B, -3, ROOM_FRONT_Z)

  // Logo wall on the pier between the two windows: walnut slats, the lit sign.
  const lw = k.at(cx, B + 0.02)
  for (let i = 0; i < 15; i++) k.box(0.1, HEAD + 0.1, 0.05, i % 2 ? C.walnut : '#8a5c3c', -1.26 + i * 0.18, (HEAD + 0.1) / 2, 0.02, { parent: lw, ...quiet })
  k.box(2.3, 0.82, 0.05, '#1f3a4a', 0, 2.15, 0.07, { parent: lw, mat: 'glossy', ...quiet })
  k.print(2.2, 0.73, DECOR.logo, 0, 2.15, 0.1, { parent: lw, mat: 'decorGlow' })

  // Curved reception desk facing the entrance, with a chair behind it.
  const r = k.at(cx, -3.3)
  const arc = { start: -0.9, length: 1.8 }
  k.add(new CylinderGeometry(1.9, 1.9, 1.02, 28, 1, false, arc.start, arc.length), '#f4f1ea', 0, 0.51, 0, { parent: r })
  k.add(new CylinderGeometry(1.92, 1.92, 0.12, 28, 1, true, arc.start, arc.length), '#3f8f8b', 0, 0.16, 0, { parent: r, ...quiet })
  k.add(new CylinderGeometry(2.0, 2.0, 0.05, 28, 1, false, arc.start - 0.02, arc.length + 0.04), C.walnut, 0, 1.05, 0, { parent: r })
  k.add(new CylinderGeometry(1.55, 1.55, 0.04, 28, 1, false, arc.start + 0.1, arc.length - 0.2), '#e6e0d6', 0, 0.76, 0, { parent: r, ...quiet })
  for (const x of [-0.5, 0.45]) {
    const m = k.at(x, 1.25, Math.PI + x * 0.3, 0.78, r)
    k.box(0.12, 0.012, 0.1, C.charcoal, 0, 0.006, 0, { parent: m, ...quiet })
    k.box(0.03, 0.2, 0.03, C.charcoal, 0, 0.1, 0, { parent: m, ...quiet })
    k.box(0.46, 0.28, 0.03, '#2f343b', 0, 0.3, 0.01, { parent: m, mat: 'glossy' })
  }
  k.cyl(0.05, 0.06, 0.04, '#d4af37', 0.95, 1.1, 1.45, { parent: r, mat: 'glossy', ...quiet }, 10) // bell
  k.ball(0.04, '#d4af37', 0.95, 1.13, 1.45, { parent: r, mat: 'glossy', ...quiet }, 8)
  k.cyl(0.07, 0.05, 0.2, '#cfe6ee', -1.05, 1.17, 1.4, { parent: r, mat: 'glossy', ...quiet }, 10)
  for (let i = 0; i < 6; i++) k.ball(0.05, ['#f28cb3', '#ffd166', '#ffffff'][i % 3], -1.05 + Math.cos(i) * 0.07, 1.33 + (i % 2) * 0.04, 1.4 + Math.sin(i) * 0.07, { parent: r, ...quiet }, 6)
  officeChair(k, k.root, cx + 0.3, -3.65, 0.2, '#2f3a40')
  for (const x of [-1.0, 0, 1.0]) pendant(k, lv, cx + x, -2.2, 2.5, 'globe')

  // Waiting area: rug, sofa, coffee table, armchairs, a floor lamp and magazines.
  const sx = cx - 4.4
  k.print(4.6, 2.8, ATLAS.rugLounge, sx, 0.012, -2.5, { rx: -Math.PI / 2 })
  sofa(k, k.root, sx, -3.43, 3, '#5d7d8c', '#6f909e')
  k.soft(0.44, 0.4, 0.13, 0.06, C.mustard, sx - 1.15, 0.72, -3.63, { rz: 0.15, rx: -0.25 })
  k.soft(0.44, 0.4, 0.13, 0.06, C.cream, sx + 1.15, 0.72, -3.63, { rz: -0.15, rx: -0.25 })
  const t = k.at(sx, -2.1)
  k.cyl(0.55, 0.55, 0.04, '#efece6', 0, 0.4, 0, { parent: t, mat: 'glossy' }, 28)
  k.cyl(0.04, 0.04, 0.38, '#c9a24a', 0, 0.2, 0, { parent: t, mat: 'glossy', ...quiet }, 8)
  k.cyl(0.25, 0.25, 0.02, '#c9a24a', 0, 0.01, 0, { parent: t, mat: 'glossy', ...quiet }, 16)
  for (let i = 0; i < 3; i++) k.box(0.22, 0.01, 0.3, BOOK_COLORS[i * 2], -0.2 + i * 0.05, 0.43 + i * 0.01, 0.05, { parent: t, ry: i * 0.3, ...quiet })
  smallPlant(k, 0.25, 0.42, -0.1, 0.45, 'succulent', t)
  armchair(k, k.root, sx - 2.05, -2.1, Q, C.mustard)
  armchair(k, k.root, sx + 2.05, -2.1, -Q, C.mustard)
  floorLamp(k, lv, sx - 2.3, -3.6)

  // An olive tree under the right window, the directory by the lifts, plants by the doors.
  indoorTree(k, k.root, cx + 4.7, -3.4, 1.05)
  const dir = k.at(cx + 5.9, 0.4)
  k.box(0.6, 1.75, 0.1, '#26313a', 0, 0.875, 0, { parent: dir, mat: 'glossy' })
  k.print(0.5, 0.75, ATLAS.directory, 0, 1.2, 0.052, { parent: dir })
  k.box(0.7, 0.05, 0.3, '#9aa3ad', 0, 0.025, 0, { parent: dir, mat: 'glossy', ...quiet })
  for (const x of [-W + 0.5, -3.5]) tallPlant(k, x, 1.05, 0.65)
  // Posters on the outer piers.
  for (const [x, rect] of [[-W + 0.65, ATLAS.posterSunset], [-3.65, ATLAS.posterLeaf]] as const) {
    const g = k.at(x, B + 0.02, 0, 1.75)
    k.box(0.72, 1.02, 0.04, C.walnut, 0, 0, 0.02, { parent: g, ...quiet })
    k.print(0.64, 0.94, rect, 0, 0, 0.045, { parent: g })
  }
  hangingSign(k, ATLAS.signLobby, cx - 4.4)
}

function cafe(k: Kit, lv: LevelOut, cx: number, out: AmenityOut) {
  stoneTiles(k, cx - 3.6, B, cx + 3.6, ROOM_FRONT_Z)
  // Counter against the back wall (local frame: z out of the wall).
  const counter = k.at(cx - 2.05, B + 0.4)
  const len = 2.7
  k.box(len, 0.9, 0.8, C.sage, 0, 0.45, 0, { parent: counter })
  k.box(len + 0.1, 0.06, 0.9, C.cream, 0, 0.93, 0.03, { parent: counter, mat: 'glossy' })
  for (const x of [-0.9, 0, 0.9]) {
    k.box(0.84, 0.7, 0.01, '#8ea98a', x, 0.45, 0.405, { parent: counter, ...quiet })
    k.box(0.22, 0.03, 0.03, C.metal, x, 0.72, 0.42, { parent: counter, mat: 'glossy', ...quiet })
  }
  k.soft(0.45, 0.5, 0.42, 0.04, '#b9473d', -0.95, 1.21, -0.05, { parent: counter, mat: 'glossy' })
  k.box(0.3, 0.03, 0.2, C.metal, -0.95, 1.0, 0.12, { parent: counter, mat: 'glossy', ...quiet })
  mug(k, counter, -0.6, 0.96, 0.15, C.white)
  mug(k, counter, -0.42, 0.96, 0.18, C.terracotta, 1)
  k.add(new SphereGeometry(0.22, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#e6f2f2', 0.25, 0.96, 0, { parent: counter, mat: 'glass', ...quiet })
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    k.ball(0.06, i % 2 ? '#d9a35b' : C.orange, 0.25 + Math.cos(a) * 0.1, 1.01 + (i % 2) * 0.04, Math.sin(a) * 0.1, { parent: counter, ...quiet }, 8)
  }
  for (let i = 0; i < 4; i++) k.cyl(0.05, 0.05, 0.2 + (i % 2) * 0.05, ['#f6c453', '#7fbfae', '#e98a6b', '#d8e6e3'][i], 0.75 + i * 0.13, 1.06, -0.2, { parent: counter, mat: 'glossy', ...quiet }, 10)
  // Menu on the left pier, a shelf of jars.
  const menu = k.at(cx - 2.95, B + 0.03, 0, 1.95)
  k.box(1.14, 0.78, 0.04, C.darkWood, 0, 0, 0.02, { parent: menu, ...quiet })
  k.print(1.06, 0.7, ATLAS.chalkboard, 0, 0, 0.045, { parent: menu })
  // Display fridge with bottles behind glass.
  const fr = k.at(cx, B + 0.42)
  k.soft(0.86, 1.95, 0.8, 0.05, '#e9eef0', 0, 0.975, 0, { parent: fr, mat: 'glossy' })
  k.box(0.74, 1.5, 0.02, '#cfe6ee', 0, 1.0, 0.41, { parent: fr, mat: 'glass', ...quiet })
  for (let row = 0; row < 3; row++) {
    k.box(0.72, 0.02, 0.6, '#d8dde0', 0, 0.42 + row * 0.48, 0.05, { parent: fr, ...quiet })
    for (let i = 0; i < 5; i++) k.cyl(0.04, 0.04, 0.22, ['#7fbfae', '#e98a6b', '#f6c453', '#9cc7e8', '#c7b2e6'][(i + row) % 5], -0.28 + i * 0.14, 0.54 + row * 0.48, 0.2, { parent: fr, mat: 'glossy', ...quiet }, 8)
  }
  k.box(0.74, 0.12, 0.02, '#3f8f8b', 0, 1.86, 0.41, { parent: fr, ...quiet })

  // Three bistro tables with chairs and pendant lamps.
  for (const [i, [tx, tz]] of ([[cx - 2.1, -1.5], [cx + 0.4, -1.5], [cx + 2.5, -2.9]] as const).entries()) {
    const table = k.at(tx, tz)
    k.cyl(0.45, 0.45, 0.04, '#f4f1ea', 0, 0.72, 0, { parent: table, mat: 'glossy' }, 24)
    k.cyl(0.035, 0.035, 0.68, C.charcoal, 0, 0.36, 0, { parent: table }, 8)
    k.cyl(0.24, 0.26, 0.03, C.charcoal, 0, 0.015, 0, { parent: table, ...quiet }, 14)
    mug(k, table, 0.2, 0.74, 0.12, i % 2 ? C.teal : C.terracotta)
    if (i !== 1) k.box(0.12, 0.03, 0.12, '#e3c48f', -0.15, 0.755, -0.1, { parent: table, ry: 0.4, ...quiet })
    bistroChair(k, k.root, tx, tz - 0.78, 0)
    bistroChair(k, k.root, tx, tz + 0.78, Math.PI)
    pendant(k, lv, tx, tz, 2.15, 'cone', i % 2 ? '#3f8f8b' : '#c8765a')
  }
  // Water cooler, plants, the clock and the sign.
  const cooler = k.at(cx + 2.42, 0.7)
  k.box(0.34, 0.9, 0.34, C.white, 0, 0.45, 0, { parent: cooler, mat: 'glossy' })
  k.cyl(0.15, 0.15, 0.42, '#9fd3ec', 0, 1.13, 0, { parent: cooler, mat: 'glass' }, 14)
  k.ball(0.15, '#9fd3ec', 0, 1.34, 0, { parent: cooler, mat: 'glass', s: [1, 0.4, 1] }, 12)
  tallPlant(k, cx - 3.1, 0.9, 0.65)
  monstera(k, cx + 3.15, -3.95)
  clock(k, cx + 2.95, 2.0, out)
  hangingSign(k, ATLAS.signCafe, cx - 1.2)
  out.lamps.push({ level: lv.level, at: new Vector3(cx - 0.6, 2.0, -1.6) })
}

// ---------- upper floors ----------

function leisure(k: Kit, lv: LevelOut, cx: number, b: Building, floor: number) {
  const gx = cx - 1.7
  const gz = -2.9
  k.print(3.4, 3.4, ATLAS.rugPlay, gx, 0.012, gz - 0.1, { rx: -Math.PI / 2 })
  for (const [i, x] of [cx + 1.9, cx + 2.8].entries()) {
    const arcade = k.at(x, B + 0.42)
    k.box(0.8, 1.8, 0.75, i ? '#5a2c5a' : '#2c2f5a', 0, 0.9, 0, { parent: arcade })
    k.box(0.82, 0.05, 0.4, i ? '#4ee6a8' : '#ff5c8a', 0, 0.95, 0.36, { parent: arcade, rx: 0.3, ...quiet })
    k.print(0.62, 0.5, ATLAS.arcadeScreen, 0, 1.28, 0.38, { parent: arcade, mat: 'screen', rx: -0.18 })
    k.print(0.78, 0.22, ATLAS.arcadeMarquee, 0, 1.68, 0.38, { parent: arcade, mat: 'screen' })
    for (const [bx, color] of [[-0.18, '#ffd166'], [0, '#4ee6a8'], [0.15, '#5cc8ff']] as const) {
      k.cyl(0.03, 0.03, 0.03, color, bx, 1.02, 0.47, { parent: arcade, mat: 'glossy', rx: 0.3, ...quiet }, 8)
    }
    lv.lampGlows.push(new Vector3(x, 1.3, B + 0.9))
  }
  // Low games table and beanbags where the spots are.
  const table = k.at(gx, gz)
  k.cyl(0.52, 0.52, 0.05, C.oak, 0, 0.32, 0, { parent: table }, 22)
  k.cyl(0.08, 0.12, 0.3, C.walnut, 0, 0.15, 0, { parent: table }, 8)
  k.print(0.48, 0.48, ATLAS.boardGame, 0, 0.348, 0, { parent: table, rx: -Math.PI / 2, ry: 0.3 })
  mug(k, table, 0.36, 0.345, 0.2, C.mustard, 1)
  for (const s of b.spots.filter((p) => p.kind === 'beanbag' && p.floor === floor)) {
    const g = k.at(s.x, s.z, s.yaw)
    const color = [C.teal, C.terracotta, C.mustard][Number(s.id.split('-').at(-1)) % 3]
    k.ball(0.42, color, 0, 0.17, -0.02, { parent: g, s: [1, 0.45, 1] }, 12)
    k.ball(0.3, color, 0, 0.32, -0.3, { parent: g, s: [1.2, 0.95, 0.6] }, 10)
  }
  // Ping-pong table along x.
  const t = k.at(cx + 0.7, -0.5, Q)
  const top = 0.66
  k.box(1.4, 0.05, 2.5, '#2f6f5e', 0, top, 0, { parent: t })
  for (const z of [-1.24, 1.24]) k.box(1.4, 0.003, 0.025, C.white, 0, top + 0.027, z, { parent: t, ...quiet })
  for (const x of [-0.69, 0, 0.69]) k.box(0.02, 0.003, 2.5, C.white, x, top + 0.027, 0, { parent: t, ...quiet })
  k.box(1.5, 0.14, 0.012, '#e8e8e8', 0, top + 0.1, 0, { parent: t })
  for (const [lx, lz] of [[-0.6, -1.1], [0.6, -1.1], [-0.6, 1.1], [0.6, 1.1]]) k.box(0.05, top - 0.03, 0.05, C.charcoal, lx, (top - 0.03) / 2, lz, { parent: t, ...quiet })
  k.ball(0.02, C.white, 0.1, top + 0.045, 0.3, { parent: t, ...quiet }, 6)
  // Bench along the left wall, a dartboard on the pier, plants and the sign.
  const bench = k.at(cx - 3.32, -0.5)
  k.box(0.44, 0.06, 1.6, C.oak, 0, 0.42, 0, { parent: bench })
  k.soft(0.4, 0.06, 1.5, 0.03, C.sage, 0, 0.47, 0, { parent: bench })
  for (const z of [-0.7, 0.7]) k.box(0.4, 0.4, 0.06, C.walnut, 0, 0.2, z, { parent: bench, ...quiet })
  const dart = k.at(cx - 2.95, B + 0.03, 0, 1.75)
  k.cyl(0.3, 0.3, 0.05, C.darkWood, 0, 0, 0.02, { parent: dart, rx: Math.PI / 2, ...quiet }, 28)
  k.add(new CircleGeometry(0.26, 36), '#ffffff', 0, 0, 0.05, { parent: dart, mat: 'prints', atlas: ATLAS.dartboard, ...quiet })
  smallPlant(k, cx + 3.3, 0, 0.9, 1.0)
  for (const x of [cx - 1.6, cx + 1.4]) pendant(k, lv, x, -1.8, 2.6, 'dome', '#ff5c8a')
  hangingSign(k, ATLAS.signOcio, cx)
}

function lounge(k: Kit, lv: LevelOut, cx: number, out: AmenityOut) {
  const lx = cx - 0.9
  const lz = -3.25
  k.print(4.6, 2.8, ATLAS.rugLounge, lx, 0.012, lz + 1.0, { rx: -Math.PI / 2 })
  sofa(k, k.root, lx, lz - 0.13, 3, C.terracotta, '#d48a6e')
  k.soft(0.44, 0.4, 0.13, 0.06, C.mustard, lx - 1.15, 0.72, lz - 0.33, { rz: 0.15, rx: -0.25 })
  k.soft(0.44, 0.4, 0.13, 0.06, C.teal, lx + 1.15, 0.72, lz - 0.33, { rz: -0.15, rx: -0.25 })
  k.soft(0.5, 0.06, 0.9, 0.03, C.sage, lx - 1.6, 0.73, lz - 0.08)
  const table = k.at(lx, lz + 1.15)
  k.cyl(0.5, 0.5, 0.05, C.oak, 0, 0.36, 0, { parent: table }, 24)
  k.cyl(0.08, 0.12, 0.34, C.walnut, 0, 0.17, 0, { parent: table }, 8)
  mug(k, table, 0.2, 0.385, 0.15, C.cream)
  mug(k, table, -0.25, 0.385, 0.18, C.teal, 2)
  smallPlant(k, 0.05, 0.385, -0.2, 0.5, 'succulent', table)
  armchair(k, k.root, lx - 2.05, lz + 1.15, Q, C.mustard)
  armchair(k, k.root, lx + 2.05, lz + 1.15, -Q, C.teal)
  floorLamp(k, lv, lx - 1.95, lz - 0.45)
  out.lamps.push({ level: lv.level, at: new Vector3(lx - 1.6, 1.5, lz + 0.3) })

  // Window seat with cushions.
  const seat = k.at(cx + 2.72, B + 0.24)
  k.box(1.64, 0.42, 0.45, C.oak, 0, 0.21, 0, { parent: seat })
  k.soft(1.56, 0.1, 0.42, 0.04, '#e8d5b5', 0, 0.47, 0.01, { parent: seat })
  for (const [x, c] of [[-0.45, C.rose], [0.4, C.sage]] as const) k.soft(0.42, 0.36, 0.12, 0.05, c, x, 0.66, -0.12, { parent: seat, rx: -0.2 })
  // Bookcase along the right wall, facing into the room.
  const shelf = k.at(cx + 3.37, -0.8, -Q)
  for (let i = 0; i < 3; i++) {
    const y = 0.08 + i * 0.5
    k.box(1.6, 0.04, 0.34, C.oak, 0, y, 0, { parent: shelf })
    for (let j = 0; j < 10; j++) {
      const h = 0.24 + ((j * 53 + i) % 7) * 0.02
      k.box(0.09, h, 0.22, BOOK_COLORS[(j + i * 3) % BOOK_COLORS.length], -0.68 + j * 0.14, y + 0.02 + h / 2, 0, { parent: shelf, ...quiet })
    }
  }
  k.box(1.6, 0.04, 0.34, C.oak, 0, 1.6, 0, { parent: shelf })
  for (const s of [-1, 1]) k.box(0.05, 1.62, 0.36, C.oak, s * 0.82, 0.81, 0, { parent: shelf })
  smallPlant(k, 0.5, 1.62, 0, 0.6, 'bush', shelf)
  monstera(k, cx - 3.1, -4.0)
  wallShelf(k, k.root, cx - 2.95, 1.9, B + 0.13, 1.1, 3)
  // Hanging plants by the window.
  for (const x of [cx - 1.8, cx + 1.4]) {
    k.cyl(0.004, 0.004, 1.0, '#c9b48a', x, CEILING - 0.5, B + 0.45, quiet, 3)
    k.cyl(0.14, 0.1, 0.16, C.potWhite, x, CEILING - 1.05, B + 0.45, { mat: 'glossy', ...quiet }, 12)
    for (let i = 0; i < 5; i++) k.ball(0.09, i % 2 ? C.leaf : C.leafLight, x + Math.cos(i * 1.3) * 0.12, CEILING - 1.05 - (i % 3) * 0.12, B + 0.45 + Math.sin(i * 1.3) * 0.12, quiet, 7)
  }
  hangingSign(k, ATLAS.signDescanso, cx)
}

function boardroom(k: Kit, lv: LevelOut, cx: number) {
  rug(k, cx, -1.6, 5.6, 2.9, '#6d7f8c', '#4c5a64')
  // Long walnut table on two pedestals; executive chairs at the spots.
  const t = k.at(cx, -1.6)
  k.soft(4.2, 0.06, 1.4, 0.03, C.walnut, 0, 0.74, 0, { parent: t })
  for (const x of [-1.3, 1.3]) {
    k.box(0.5, 0.7, 0.5, '#3a3f46', x, 0.36, 0, { parent: t, mat: 'glossy' })
    k.box(0.8, 0.03, 0.8, '#3a3f46', x, 0.015, 0, { parent: t, mat: 'glossy', ...quiet })
  }
  for (let i = 0; i < 6; i++) {
    const x = -1.4 + (i % 3) * 1.4
    const front = i >= 3
    k.box(0.3, 0.006, 0.22, '#f7f5f0', x, 0.775, front ? 0.42 : -0.42, { parent: t, ry: (i - 2.5) * 0.1, ...quiet })
    k.cyl(0.03, 0.025, 0.1, '#cfe6ee', x + 0.25, 0.82, front ? 0.45 : -0.45, { parent: t, mat: 'glass', ...quiet }, 8)
  }
  k.cyl(0.14, 0.1, 0.12, C.potWhite, 0, 0.83, 0, { parent: t, mat: 'glossy', ...quiet }, 12)
  for (let i = 0; i < 7; i++) k.ball(0.06, i % 2 ? '#ffffff' : C.leafLight, Math.cos(i) * 0.08, 0.93 + (i % 3) * 0.03, Math.sin(i) * 0.08, { parent: t, ...quiet }, 6)
  for (const [x, z, ry] of [[-1.4, -2.65, 0], [0, -2.65, 0], [1.4, -2.65, 0], [-1.4, -0.55, Math.PI], [0, -0.55, Math.PI], [1.4, -0.55, Math.PI], [-2.65, -1.6, Q], [2.65, -1.6, -Q]] as const) {
    officeChair(k, k.root, cx + x, z, ry, '#2b2f36', true)
  }
  // Credenza and the big screen in front of the window.
  const cr = k.at(cx, B + 0.24)
  k.box(2.4, 0.5, 0.44, C.walnut, 0, 0.27, 0, { parent: cr })
  for (const x of [-0.8, 0, 0.8]) k.box(0.76, 0.4, 0.01, '#6a4630', x, 0.27, 0.225, { parent: cr, ...quiet })
  k.box(0.08, 0.6, 0.08, C.charcoal, 0, 0.82, 0, { parent: cr, ...quiet })
  k.box(1.9, 1.08, 0.05, '#15191f', 0, 1.55, 0.02, { parent: cr, mat: 'glossy' })
  k.print(1.8, 1.0, DECOR.dashboard, 0, 1.55, 0.05, { parent: cr, mat: 'decorGlow' })
  for (const x of [cx - 3.2, cx + 3.2]) tallPlant(k, x, B + 0.3, 0.7)
  // Linear pendant over the table.
  k.box(3.4, 0.05, 0.12, '#2f3a40', cx, 2.45, -1.6, { mat: 'glossy', ...quiet })
  k.box(3.3, 0.012, 0.08, '#ffffff', cx, 2.42, -1.6, { mat: 'shade', ...quiet })
  for (const x of [-1.5, 1.5]) k.cyl(0.005, 0.005, CEILING - 2.47, '#2a2a2a', cx + x, (CEILING + 2.47) / 2, -1.6, quiet, 4)
  lv.lampGlows.push(new Vector3(cx - 0.9, 2.3, -1.6), new Vector3(cx + 0.9, 2.3, -1.6))
  doorSign(k, ATLAS.signBoardroom, { x: cx, z: ROOM_FRONT_Z }, 1.4, 0.35)
}

function meeting(k: Kit, lv: LevelOut, cx: number) {
  const tx = cx - 1.2
  const tz = -1.8
  rug(k, tx, tz, 3.0, 3.0, '#c9b48a', '#a88f63')
  const t = k.at(tx, tz)
  k.cyl(0.6, 0.6, 0.05, '#f4f1ea', 0, 0.74, 0, { parent: t, mat: 'glossy' }, 28)
  k.cyl(0.05, 0.05, 0.7, C.charcoal, 0, 0.36, 0, { parent: t }, 8)
  k.cyl(0.3, 0.32, 0.03, C.charcoal, 0, 0.015, 0, { parent: t, ...quiet }, 16)
  k.box(0.32, 0.02, 0.22, '#c6c9cf', 0.15, 0.775, 0.1, { parent: t, mat: 'glossy', ry: 0.4, ...quiet })
  mug(k, t, -0.25, 0.765, -0.1, C.teal)
  for (const [x, z, ry] of [[0, -0.95, 0], [0, 0.95, Math.PI], [-0.95, 0, Q], [0.95, 0, -Q]] as const) bistroChair(k, k.root, tx + x, tz + z, ry, C.walnut)
  // Whiteboard on the left pier, a corner to sit by the window.
  const wb = k.at(cx - 2.95, B + 0.03, 0, 1.7)
  k.box(1.18, 0.8, 0.03, '#b8bec6', 0, 0, 0.015, { parent: wb, ...quiet })
  k.print(1.1, 0.72, DECOR.whiteboard, 0, 0, 0.035, { parent: wb, mat: 'decor' })
  armchair(k, k.root, cx + 1.7, -3.5, 0, C.sage)
  armchair(k, k.root, cx + 3.0, -3.5, 0, C.rose)
  k.cyl(0.2, 0.2, 0.04, C.oak, cx + 2.35, 0.5, -3.55, {}, 16)
  k.cyl(0.03, 0.03, 0.5, C.charcoal, cx + 2.35, 0.25, -3.55, quiet, 6)
  smallPlant(k, cx + 2.35, 0.52, -3.55, 0.45, 'succulent')
  tallPlant(k, cx + 3.2, 0.9, 0.6)
  pendant(k, lv, tx, tz, 2.3, 'dome', '#c9a24a')
  doorSign(k, ATLAS.signMeeting, { x: cx, z: ROOM_FRONT_Z }, 1.4, 0.35)
}

function gym(k: Kit, cx: number) {
  // Rubber floor, mirrors, two treadmills, mats, a dumbbell rack, gym balls.
  k.box(7.1, 0.012, 5.9, '#5a6068', cx, 0.006, (B + ROOM_FRONT_Z) / 2, quiet)
  for (const [x, color] of [[cx - 2.4, '#ff6b6b'], [cx - 1.1, '#4ecdc4']] as const) {
    const tm = k.at(x, -3.4)
    k.soft(0.74, 0.14, 1.7, 0.04, '#2b2f36', 0, 0.08, 0, { parent: tm })
    k.box(0.56, 0.01, 1.5, '#3a3f46', 0, 0.155, 0.02, { parent: tm, ...quiet })
    for (const s of [-1, 1]) k.box(0.05, 1.1, 0.05, '#c6ccd3', s * 0.33, 0.62, -0.75, { parent: tm, mat: 'glossy', rx: -0.15 })
    k.box(0.7, 0.32, 0.12, '#2b2f36', 0, 1.2, -0.85, { parent: tm, mat: 'glossy', rx: 0.5 })
    k.box(0.32, 0.16, 0.01, color, 0, 1.22, -0.79, { parent: tm, rx: 0.5, ...quiet })
    k.box(0.7, 0.04, 0.04, '#c6ccd3', 0, 1.0, -0.62, { parent: tm, mat: 'glossy', ...quiet })
  }
  for (const [i, x] of [cx + 0.6, cx + 1.9, cx + 3.1].entries()) k.box(0.62, 0.012, 1.7, ['#3fb6a8', '#ff8a5c', '#c7b2e6'][i], x, 0.018, -1.6, quiet)
  const rack = k.at(cx + 2.2, B + 0.22)
  k.box(2.3, 0.05, 0.4, '#2b2f36', 0, 0.45, 0, { parent: rack, mat: 'glossy' })
  k.box(2.3, 0.05, 0.4, '#2b2f36', 0, 0.15, 0, { parent: rack, mat: 'glossy' })
  for (const s of [-1, 1]) k.box(0.05, 0.5, 0.4, '#2b2f36', s * 1.12, 0.25, 0, { parent: rack, ...quiet })
  for (let i = 0; i < 6; i++) {
    for (const y of [0.53, 0.23]) {
      const x = -0.95 + i * 0.38
      k.cyl(0.012, 0.012, 0.22, C.metal, x, y, 0, { parent: rack, rz: Q, mat: 'glossy', ...quiet }, 5)
      for (const s of [-1, 1]) k.cyl(0.045 + i * 0.004, 0.045 + i * 0.004, 0.05, '#1f2328', x + s * 0.1, y, 0, { parent: rack, rz: Q, ...quiet }, 8)
    }
  }
  // Mirror on the right pier and above the rack.
  k.box(1.25, 2.2, 0.02, '#cfe0ea', cx + 2.95, 1.75, B + 0.03, { mat: 'glossy', ...quiet })
  for (const [x, c] of [[cx - 3.0, '#5cc8ff'], [cx - 2.4, '#ff8a5c']] as const) k.ball(0.32, c, x, 0.32, 0.9, { mat: 'glossy' }, 14)
  for (let i = 0; i < 3; i++) k.cyl(0.035, 0.035, 0.2, ['#5cc8ff', '#38e08a', '#ffd166'][i], cx - 0.2 + i * 0.1, 0.1, -4.2, { mat: 'glossy', ...quiet }, 8)
  const towels = k.at(cx - 3.45, -1.5, Q)
  k.box(1.0, 0.04, 0.04, C.metal, 0, 1.1, 0, { parent: towels, mat: 'glossy', ...quiet })
  for (let i = 0; i < 3; i++) k.box(0.28, 0.5, 0.03, ['#f7f5f0', '#9cc7e8', '#f2a3a3'][i], -0.33 + i * 0.33, 0.85, 0.02, { parent: towels, ...quiet })
  tallPlant(k, cx - 3.15, -4.0, 0.6)
  hangingSign(k, ATLAS.signGym, cx + 0.3)
}

// ---------- roof ----------

function terrace(k: Kit, lv: LevelOut) {
  const W = HALF_WIDTH
  // Roof membrane, a wooden deck on the left, grass and stepping stones on the right.
  k.box(2 * W, 0.04, 8.4, '#b8b2a8', 0, 0.0, (B + 3.9) / 2, quiet)
  for (let x = -W; x < -3.05; x += 0.2) k.box(0.18, 0.04, 8.2, (Math.round((x + W) / 0.2) % 3 === 0 ? '#b98a5c' : '#c99a68'), x + 0.1, 0.035, (B + 3.9) / 2, quiet)
  // Mown stripes, then tufts and wild flowers: flat enough for people to walk over.
  for (let i = 0, x = 3; x < W - 0.01; i++, x += 1.2) {
    const w = Math.min(1.2, W - x)
    k.box(w, 0.05, 8.2, i % 2 ? '#86b463' : '#7aa95a', x + w / 2, 0.03, (B + 3.9) / 2, quiet)
  }
  for (let i = 0; i < 46; i++) {
    const x = 3.4 + ((i * 7.31) % 13.6)
    const z = B + 0.4 + ((i * 3.97) % 7.6)
    k.add(new ConeGeometry(0.06, 0.16, 4), i % 3 ? '#5f9446' : '#9cc46e', x, 0.12, z, { ...quiet, ry: i })
    if (i % 4 === 0) k.ball(0.035, ['#ffffff', '#ffd166', '#f28cb3'][i % 3], x + 0.05, 0.13, z + 0.04, quiet, 5)
  }
  for (let x = 3.6; x < W - 0.4; x += 0.75) k.cyl(0.28, 0.28, 0.03, '#ddd3c3', x, 0.06, 2.3 + Math.sin(x) * 0.15, { ...quiet, s: [1, 1, 0.8] }, 7)
  stoneTiles(k, -3, CORE_BACK, 3, 3.9, 0.05)

  // Sun loungers with parasols on the deck.
  for (const x of [-15.8, -14.6, -12.0, -10.8]) {
    const g = k.at(x, 0.9)
    k.box(0.62, 0.05, 1.0, C.white, 0, 0.27, 0.35, { parent: g })
    k.soft(0.56, 0.06, 0.95, 0.03, x < -13 ? '#3f8f8b' : '#e9a23b', 0, 0.32, 0.35, { parent: g })
    k.box(0.62, 0.05, 0.7, C.white, 0, 0.5, -0.38, { parent: g, rx: -0.9 })
    k.soft(0.56, 0.06, 0.66, 0.03, x < -13 ? '#3f8f8b' : '#e9a23b', 0, 0.55, -0.36, { parent: g, rx: -0.9 })
    for (const [lx, lz] of [[-0.27, 0.8], [0.27, 0.8], [-0.27, -0.1], [0.27, -0.1]]) k.cyl(0.02, 0.02, 0.26, C.metal, lx, 0.13, lz, { parent: g, ...quiet }, 5)
  }
  for (const [i, x] of [-15.2, -11.4].entries()) {
    const p = k.at(x, 0.5)
    k.cyl(0.2, 0.2, 0.45, C.oak, 0, 0.225, 0, { parent: p }, 14)
    k.cyl(0.02, 0.02, 2.2, C.white, 0, 1.3, 0, { parent: p, ...quiet }, 6)
    k.add(new ConeGeometry(1.3, 0.45, 10, 1, true), i ? '#f2a65a' : '#f3ead9', 0, 2.3, 0, { parent: p })
    k.ball(0.05, C.white, 0, 2.55, 0, { parent: p, ...quiet }, 6)
    mug(k, p, 0.08, 0.45, 0.05, C.teal)
  }
  // Planters with grasses along the back of the deck.
  const pl = k.at(-12.95, B + 0.28)
  k.box(8.7, 0.5, 0.55, '#8a6a4c', 0, 0.25, 0, { parent: pl })
  for (let x = -4.1; x <= 4.1; x += 0.42) {
    const tall = Math.round(x * 10) % 3 === 0
    k.add(new ConeGeometry(0.13, tall ? 0.9 : 0.55, 6), tall ? '#a9b86a' : '#6f9a4f', x, tall ? 0.95 : 0.78, 0, { parent: pl })
    if (!tall) k.ball(0.05, ['#f28cb3', '#ffd166', '#c7b2e6'][Math.round(x * 10) % 3 === 1 ? 1 : 0], x + 0.08, 1.0, 0.05, { parent: pl, ...quiet }, 5)
  }
  // Bistro tables under string lights.
  for (const tx of [-7.6, -5.3]) {
    const t = k.at(tx, -2.6)
    k.cyl(0.45, 0.45, 0.04, '#f4f1ea', 0, 0.72, 0, { parent: t, mat: 'glossy' }, 22)
    k.cyl(0.035, 0.035, 0.7, C.charcoal, 0, 0.36, 0, { parent: t }, 8)
    k.cyl(0.25, 0.25, 0.03, C.charcoal, 0, 0.015, 0, { parent: t, ...quiet }, 14)
    mug(k, t, 0.15, 0.74, 0.1, C.terracotta)
    bistroChair(k, k.root, tx, -3.4, 0, C.walnut)
    bistroChair(k, k.root, tx, -1.8, Math.PI, C.walnut)
  }
  stringLights(k, lv, [[-17.0, 3.4], [-9.0, 3.4], [-3.4, 3.4]], 2.7)
  stringLights(k, lv, [[-9.0, -1.0], [-3.4, -1.0]], 2.6)
  for (const [x, z] of [[-17.0, 3.4], [-9.0, 3.4], [-3.4, 3.4], [-9.0, -1.0], [-3.4, -1.0]]) k.cyl(0.035, 0.035, 2.8, C.charcoal, x, 1.4, z, quiet, 6)

  // Vegetable beds, the pergola with its bench, air conditioning units.
  for (const x0 of [4.0, 8.0]) {
    const bed = k.at(x0 + 1.5, -3.8)
    k.box(3.0, 0.5, 1.0, '#a0764f', 0, 0.25, 0, { parent: bed })
    k.box(2.85, 0.04, 0.85, '#5a4334', 0, 0.5, 0, { parent: bed, ...quiet })
    for (let i = 0; i < 9; i++) {
      const px = -1.2 + (i % 5) * 0.6
      const pz = i < 5 ? -0.2 : 0.2
      k.ball(0.13, i % 2 ? C.leaf : C.leafLight, px, 0.6, pz, { parent: bed, s: [1, 0.7, 1] }, 7)
      if (x0 === 4 && i % 3 === 0) k.ball(0.045, '#e04b3a', px + 0.06, 0.68, pz + 0.05, { parent: bed, ...quiet }, 6)
      if (x0 === 8 && i % 2 === 0) k.add(new ConeGeometry(0.03, 0.1, 5), C.orange, px, 0.52, pz, { parent: bed, rx: Math.PI, ...quiet })
    }
  }
  const per = k.at(14.0, B + 0.6)
  for (const [x, z] of [[-1.5, -0.45], [1.5, -0.45], [-1.5, 0.9], [1.5, 0.9]]) k.box(0.1, 2.4, 0.1, C.walnut, x, 1.2, z, { parent: per })
  for (const z of [-0.45, 0.9]) k.box(3.3, 0.1, 0.1, C.walnut, 0, 2.4, z, { parent: per })
  for (let x = -1.5; x <= 1.5; x += 0.3) k.box(0.05, 0.08, 1.6, C.oak, x, 2.5, 0.22, { parent: per, ...quiet })
  for (let i = 0; i < 12; i++) k.ball(0.18, i % 3 ? C.leaf : C.leafLight, -1.5 + (i % 6) * 0.6, 2.55, i < 6 ? -0.3 : 0.6, { parent: per, s: [1.2, 0.5, 1] }, 7)
  const bench = k.at(14.0, B + 0.22)
  k.box(2.8, 0.42, 0.45, C.oak, 0, 0.21, 0, { parent: bench })
  k.soft(2.7, 0.08, 0.42, 0.03, '#e8d5b5', 0, 0.46, 0, { parent: bench })
  for (const x of [-0.7, 0.7]) k.soft(0.46, 0.36, 0.12, 0.05, x < 0 ? C.teal : C.mustard, x, 0.66, -0.13, { parent: bench, rx: -0.2 })
  for (const x of [16.1, 16.95]) {
    const ac = k.at(x, B + 0.45)
    k.box(0.75, 0.75, 0.85, '#d9dde1', 0, 0.375, 0, { parent: ac, mat: 'glossy' })
    k.cyl(0.26, 0.26, 0.02, '#4a5058', 0, 0.76, 0, { parent: ac, ...quiet }, 16)
  }
  // A coin telescope looking at the view, pots of lavender.
  const tel = k.at(10.3, 3.2)
  k.cyl(0.04, 0.06, 1.0, '#3f8f8b', 0, 0.5, 0, { parent: tel }, 8)
  k.cyl(0.08, 0.06, 0.4, '#3f8f8b', 0, 1.1, 0.05, { parent: tel, rx: 1.3 }, 10)
  for (const x of [-2.6, 2.6, 16.8]) {
    k.cyl(0.25, 0.2, 0.4, C.terracotta, x, 0.2, 3.2, {}, 12)
    for (let i = 0; i < 6; i++) k.add(new ConeGeometry(0.04, 0.4, 5), i % 2 ? '#9b7fd1' : '#7a62b8', x + Math.cos(i) * 0.12, 0.58, 3.2 + Math.sin(i) * 0.12, quiet)
  }
  hangingSignRoof(k)
}

/** Strings of warm bulbs between posts. */
function stringLights(k: Kit, lv: LevelOut, posts: [number, number][], height: number) {
  for (let i = 0; i < posts.length - 1; i++) {
    const [ax, az] = posts[i]
    const [bx, bz] = posts[i + 1]
    const points: Vector3[] = []
    for (let s = 0; s <= 12; s++) {
      const t = s / 12
      points.push(new Vector3(ax + (bx - ax) * t, height - Math.sin(t * Math.PI) * 0.4, az + (bz - az) * t))
    }
    const curve = new CatmullRomCurve3(points)
    k.add(new TubeGeometry(curve, 24, 0.008, 3, false), '#3a3330', 0, 0, 0, quiet)
    const n = Math.round(Math.hypot(bx - ax, bz - az) * 1.2)
    for (let j = 1; j < n; j++) {
      const p = curve.getPoint(j / n)
      p.y -= 0.05
      k.ball(0.045, '#ffffff', p.x, p.y, p.z, { mat: 'bulb', ...quiet }, 6)
      lv.bulbs.push(p)
    }
  }
}

function hangingSignRoof(k: Kit) {
  const g = k.at(-9.0, 3.4, 0, 2.2)
  k.box(1.46, 0.41, 0.04, C.darkWood, 0, 0, 0.03, { parent: g, ...quiet })
  k.print(1.4, 0.35, ATLAS.signTerrace, 0, 0, 0.055, { parent: g })
}
