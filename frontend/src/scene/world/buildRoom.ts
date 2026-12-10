import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  type Material,
  Mesh,
  type Object3D,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { bakeStatic } from '../chibi/bakeStatic'
import { ATLAS, type Rect, mapToAtlas } from './atlas'

// The office around the mascots: a cosy loft with big south-facing windows and five areas.
//
//   back wall (z = -6), windows look south ───────────────────────────────
//   │ Descanso (sofa, lamp)  │ bench · clock · books │ Ocio (arcade, darts) │
//   │ Cafetería (left wall)        mascots on the rug       Ping-pong (right) │
//   front is open: that is where the camera stands
//
// Built from simple shapes with per-vertex colours, then merged per material: the whole room is
// about a dozen draw calls. Only the clock hands stay separate, because they move.

export const ROOM = { halfWidth: 11, back: -6, front: 12, height: 4.5, sill: 0.8, lintel: 3.6 }

/** Window openings in the back wall, as [left, right] x. */
export const WINDOWS: [number, number][] = [
  [-8.2, -4.8],
  [-1.7, 1.7],
  [4.8, 8.2],
]

export interface RoomMaterials {
  /**
   * Walls and ceiling: unlit, tinted from the time of day by the caller. They cover most of the
   * screen, so skipping per-pixel lighting there is the biggest saving on integrated GPUs.
   */
  surface: Material
  /** Matte surfaces coloured per vertex: walls, wood, fabric, plants. */
  matte: Material
  /** Shiny surfaces coloured per vertex: ceramics, metal, plastic. */
  glossy: Material
  floor: Material
  /** The atlas: rugs, posters, signs, clock face. */
  prints: Material
  /** Lamp shades: glow at night. */
  shade: Material
  /** String-light bulbs. */
  bulb: Material
  /** Self-lit screens (arcade). */
  screen: Material
  /** Additive sunbeams. */
  rays: Material
}

export interface Room {
  root: Group
  geometries: BufferGeometry[]
  hourHand: Object3D
  minuteHand: Object3D
  /** Where small glows go (string-light bulbs). */
  bulbs: Vector3[]
  /** Where big glows go (lamps, arcade screen). */
  lampGlows: Vector3[]
  loungeLamp: Vector3
  cafeLamp: Vector3
}

type MatName = keyof RoomMaterials

interface Opts {
  rx?: number
  ry?: number
  rz?: number
  s?: [number, number, number]
  shadow?: boolean
  mat?: MatName
  atlas?: Rect
  parent?: Object3D
}

const tmp = new Color()

function paint(geometry: BufferGeometry, color: string): BufferGeometry {
  tmp.set(color)
  const count = geometry.getAttribute('position').count
  const data = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    data[i * 3] = tmp.r
    data[i * 3 + 1] = tmp.g
    data[i * 3 + 2] = tmp.b
  }
  geometry.setAttribute('color', new BufferAttribute(data, 3))
  return geometry
}

/** Small modelling kit: every call adds one painted mesh. */
class Kit {
  readonly mats: RoomMaterials
  readonly root: Group

  constructor(mats: RoomMaterials, root: Group) {
    this.mats = mats
    this.root = root
  }

  add(geometry: BufferGeometry, color: string, x: number, y: number, z: number, o: Opts = {}): Mesh {
    paint(geometry, color)
    if (o.atlas) mapToAtlas(geometry, o.atlas)
    const mesh = new Mesh(geometry, this.mats[o.mat ?? 'matte'])
    mesh.position.set(x, y, z)
    mesh.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)
    if (o.s) mesh.scale.set(...o.s)
    mesh.castShadow = o.shadow ?? true
    ;(o.parent ?? this.root).add(mesh)
    return mesh
  }

  box(w: number, h: number, d: number, color: string, x: number, y: number, z: number, o?: Opts) {
    return this.add(new BoxGeometry(w, h, d), color, x, y, z, o)
  }

  /** Soft box: cushions, sofas, appliances. */
  soft(w: number, h: number, d: number, r: number, color: string, x: number, y: number, z: number, o?: Opts) {
    return this.add(new RoundedBoxGeometry(w, h, d, 2, r), color, x, y, z, o)
  }

  cyl(rTop: number, rBottom: number, h: number, color: string, x: number, y: number, z: number, o?: Opts, segments = 16) {
    return this.add(new CylinderGeometry(rTop, rBottom, h, segments), color, x, y, z, o)
  }

  ball(r: number, color: string, x: number, y: number, z: number, o?: Opts, segments = 12) {
    return this.add(new SphereGeometry(r, segments, Math.max(6, segments * 0.66)), color, x, y, z, o)
  }

  /** Flat picture facing +z (or rotated), from the atlas. */
  print(w: number, h: number, rect: Rect, x: number, y: number, z: number, o: Opts = {}) {
    return this.add(new PlaneGeometry(w, h), '#ffffff', x, y, z, { shadow: false, ...o, mat: o.mat ?? 'prints', atlas: rect })
  }

  /** Local frame for a piece of furniture. */
  at(x: number, z: number, ry = 0, y = 0, parent: Object3D = this.root): Group {
    const g = new Group()
    g.position.set(x, y, z)
    g.rotation.y = ry
    parent.add(g)
    return g
  }
}

// ---------- palette ----------

const C = {
  wall: '#f1e7d8',
  wainscot: '#a9bfa2',
  ceiling: '#f4ece0',
  oak: '#c08a5a',
  walnut: '#7a5034',
  darkWood: '#5a3b28',
  terracotta: '#c8765a',
  mustard: '#dca945',
  teal: '#3f8f8b',
  sage: '#9db59a',
  rose: '#d9a3a0',
  cream: '#f3ead9',
  charcoal: '#33363d',
  metal: '#8d9299',
  white: '#f7f5f0',
  leaf: '#4f8a4b',
  leafDark: '#3a6d3a',
  leafLight: '#6ea65e',
  pot: '#c46e4b',
  potWhite: '#ece6dc',
  orange: '#f28c28',
}

const BOOK_COLORS = ['#c8765a', '#3f8f8b', '#dca945', '#6b5b95', '#9db59a', '#b94a48', '#e8dcc6', '#355c7d', '#f2a65a']

// ---------- architecture ----------

/** Flat wall or ceiling piece. `shade` bakes how much light that side of the room gets. */
function plane(k: Kit, w: number, h: number, color: string, x: number, y: number, z: number, o: Opts = {}, shade = 1) {
  const c = new Color(color).multiplyScalar(shade)
  return k.add(new PlaneGeometry(w, h), `#${c.getHexString()}`, x, y, z, { shadow: false, mat: 'surface', ...o })
}

/** Wall pieces are one-sided planes facing the room: orbit outside and they vanish (dollhouse view). */
function walls(k: Kit) {
  const { halfWidth: W, back, front, height: H, sill, lintel } = ROOM
  const depth = front - back
  const midZ = (back + front) / 2

  // Floor and ceiling
  k.add(new PlaneGeometry(2 * W, depth), '#ffffff', 0, 0, midZ, { rx: -Math.PI / 2, mat: 'floor', shadow: false })
  plane(k, 2 * W, depth, C.ceiling, 0, H, midZ, { rx: Math.PI / 2 }, 0.72)
  for (let x = -9; x <= 9; x += 3) k.box(0.22, 0.28, depth, C.walnut, x, H - 0.14, midZ, { shadow: false })

  // Back wall: wainscot below the sills, plaster above, openings for the windows
  plane(k, 2 * W, sill, C.wainscot, 0, sill / 2, back)
  plane(k, 2 * W, H - lintel, C.wall, 0, (H + lintel) / 2, back)
  const edges = [-W, ...WINDOWS.flat(), W]
  for (let i = 0; i < edges.length; i += 2) {
    const [x0, x1] = [edges[i], edges[i + 1]]
    plane(k, x1 - x0, lintel - sill, C.wall, (x0 + x1) / 2, (sill + lintel) / 2, back)
  }
  k.box(2 * W, 0.08, 0.06, C.oak, 0, sill, back + 0.03, { shadow: false }) // chair rail

  // Side walls
  for (const side of [-1, 1]) {
    const x = side * W
    const ry = side < 0 ? Math.PI / 2 : -Math.PI / 2
    plane(k, depth, sill, C.wainscot, x, sill / 2, midZ, { ry }, 0.9)
    plane(k, depth, H - sill, C.wall, x, (H + sill) / 2, midZ, { ry }, 0.9)
    k.box(0.06, 0.08, depth, C.oak, x - side * 0.03, sill, midZ, { shadow: false })
    k.box(0.05, 0.12, depth, C.walnut, x - side * 0.025, 0.06, midZ, { shadow: false }) // skirting
  }
  k.box(2 * W, 0.12, 0.05, C.walnut, 0, 0.06, back + 0.025, { shadow: false })

  for (const [x0, x1] of WINDOWS) windowFrame(k, x0, x1)
}

function windowFrame(k: Kit, x0: number, x1: number) {
  const { back, sill, lintel } = ROOM
  const w = x1 - x0
  const cx = (x0 + x1) / 2
  const h = lintel - sill
  const cy = (sill + lintel) / 2
  const reveal = 0.35
  // Reveals: the thickness of the wall, facing into the opening
  plane(k, reveal, h, C.wall, x0, cy, back - reveal / 2, { ry: Math.PI / 2 }, 0.85)
  plane(k, reveal, h, C.wall, x1, cy, back - reveal / 2, { ry: -Math.PI / 2 }, 0.85)
  plane(k, w, reveal, C.wall, cx, lintel, back - reveal / 2, { rx: Math.PI / 2 }, 0.75)
  // Frame, mullion and transom
  const z = back - 0.28
  const bar = 0.08
  k.box(w, bar, bar, C.white, cx, lintel - bar / 2, z, { shadow: false })
  k.box(w, bar, bar, C.white, cx, sill + bar / 2, z, { shadow: false })
  k.box(bar, h, bar, C.white, x0 + bar / 2, cy, z, { shadow: false })
  k.box(bar, h, bar, C.white, x1 - bar / 2, cy, z, { shadow: false })
  k.box(0.06, h, 0.06, C.white, cx, cy, z, { shadow: false })
  k.box(w, 0.06, 0.06, C.white, cx, sill + h * 0.62, z, { shadow: false })
  // Deep sill inside, with a couple of small plants
  k.box(w + 0.3, 0.07, reveal + 0.28, C.oak, cx, sill + 0.035, back - reveal / 2 + 0.14, { shadow: false })
  smallPlant(k, x0 + 0.35, sill + 0.07, back + 0.05, 0.6)
  smallPlant(k, x1 - 0.4, sill + 0.07, back + 0.05, 0.5, 'succulent')
  // Curtains on a rod
  k.cyl(0.025, 0.025, w + 1.3, C.darkWood, cx, lintel + 0.22, back + 0.18, { rz: Math.PI / 2, shadow: false }, 8)
  for (const side of [-1, 1]) {
    const edge = side < 0 ? x0 - 0.25 : x1 + 0.25
    for (let i = 0; i < 4; i++) {
      k.cyl(0.075, 0.09, lintel + 0.1, C.rose, edge + side * (i * 0.11 - 0.15), (lintel + 0.1) / 2 + 0.08, back + 0.2 + (i % 2) * 0.04, {}, 10)
    }
  }
}

// ---------- props ----------

function smallPlant(k: Kit, x: number, y: number, z: number, scale = 1, kind: 'bush' | 'succulent' = 'bush') {
  const g = k.at(x, z, 0, y)
  g.scale.setScalar(scale)
  k.cyl(0.16, 0.12, 0.24, kind === 'bush' ? C.pot : C.potWhite, 0, 0.12, 0, { parent: g }, 12)
  if (kind === 'succulent') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      k.add(new ConeGeometry(0.05, 0.2, 6), C.leafLight, Math.cos(a) * 0.06, 0.32, Math.sin(a) * 0.06, { parent: g, rz: Math.cos(a) * 0.5, rx: -Math.sin(a) * 0.5 })
    }
    return
  }
  k.ball(0.2, C.leaf, 0, 0.36, 0, { parent: g, s: [1, 0.85, 1] }, 10)
  k.ball(0.14, C.leafLight, 0.1, 0.46, 0.05, { parent: g }, 8)
  k.ball(0.13, C.leafDark, -0.1, 0.44, -0.04, { parent: g }, 8)
}

function tallPlant(k: Kit, x: number, z: number, scale = 1) {
  const g = k.at(x, z)
  g.scale.setScalar(scale)
  k.cyl(0.28, 0.22, 0.5, C.pot, 0, 0.25, 0, { parent: g }, 16)
  k.cyl(0.26, 0.26, 0.03, '#4a3426', 0, 0.49, 0, { parent: g, shadow: false }, 16)
  k.cyl(0.035, 0.05, 1.3, C.darkWood, 0, 1.1, 0, { parent: g }, 6)
  const leaves: [number, number, number, number, string][] = [
    [0, 1.9, 0, 0.42, C.leaf],
    [0.25, 1.6, 0.1, 0.3, C.leafDark],
    [-0.22, 1.55, -0.1, 0.32, C.leafLight],
    [0.1, 1.3, -0.22, 0.26, C.leaf],
    [-0.15, 2.15, 0.12, 0.26, C.leafLight],
  ]
  for (const [lx, ly, lz, r, color] of leaves) k.ball(r, color, lx, ly, lz, { parent: g, s: [1, 0.8, 1] }, 10)
}

function monstera(k: Kit, x: number, z: number) {
  const g = k.at(x, z)
  k.cyl(0.3, 0.26, 0.45, C.potWhite, 0, 0.225, 0, { parent: g, mat: 'glossy' }, 16)
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + i * 0.3
    const lean = 0.5 + (i % 3) * 0.2
    const len = 0.55 + (i % 4) * 0.12
    const stem = k.at(0, 0, a, 0.42, g)
    stem.rotation.z = lean
    k.cyl(0.015, 0.02, len, C.leafDark, 0, len / 2, 0, { parent: stem, shadow: false }, 5)
    k.ball(0.26, i % 2 ? C.leaf : C.leafDark, 0, len + 0.1, 0, { parent: stem, s: [1, 0.18, 0.75], rz: -lean * 0.6 }, 10)
  }
}

function books(k: Kit, parent: Object3D, x: number, y: number, z: number, length: number, seed: number) {
  let cursor = x - length / 2
  let i = seed
  while (cursor < x + length / 2 - 0.05) {
    const t = 0.05 + ((i * 37) % 5) * 0.012
    const h = 0.24 + ((i * 53) % 7) * 0.02
    const tilt = i % 9 === 4 ? 0.25 : 0
    k.box(t, h, 0.2, BOOK_COLORS[i % BOOK_COLORS.length], cursor + t / 2 + (tilt ? 0.06 : 0), y + h / 2, z, { parent, rz: -tilt, shadow: false })
    cursor += t + 0.006 + (tilt ? 0.08 : 0)
    i++
  }
}

function mug(k: Kit, parent: Object3D, x: number, y: number, z: number, color: string, ry = 0) {
  k.cyl(0.05, 0.045, 0.1, color, x, y + 0.05, z, { parent, mat: 'glossy', shadow: false }, 12)
  k.add(new TorusGeometry(0.03, 0.009, 6, 10), color, x + Math.cos(ry) * 0.055, y + 0.05, z - Math.sin(ry) * 0.055, {
    parent,
    mat: 'glossy',
    ry,
    shadow: false,
  })
}

function poster(k: Kit, rect: Rect, w: number, h: number, x: number, y: number, z: number, ry = 0) {
  const g = k.at(x, z, ry, y)
  k.box(w + 0.1, h + 0.1, 0.04, C.walnut, 0, 0, 0.02, { parent: g, shadow: false })
  k.print(w, h, rect, 0, 0, 0.045, { parent: g })
}

function sign(k: Kit, rect: Rect, x: number, y: number, z: number, ry = 0) {
  const g = k.at(x, z, ry, y)
  k.print(1.4, 0.35, rect, 0, 0, 0.03, { parent: g })
  k.box(1.46, 0.41, 0.04, C.darkWood, 0, 0, 0.005, { parent: g, shadow: false })
}

// ---------- areas ----------

function lounge(k: Kit, room: Room) {
  // Rug, sofa under the left window, coffee table, armchair, reading lamp
  k.print(4.8, 2.6, ATLAS.rugLounge, -6.5, 0.012, -3.8, { rx: -Math.PI / 2 })

  const sofa = k.at(-6.5, -5.1)
  k.soft(3.2, 0.42, 1.0, 0.08, C.terracotta, 0, 0.33, 0, { parent: sofa })
  k.soft(3.2, 0.62, 0.26, 0.1, C.terracotta, 0, 0.78, -0.38, { parent: sofa })
  for (const side of [-1, 1]) k.soft(0.26, 0.56, 1.0, 0.1, C.terracotta, side * 1.6, 0.6, 0, { parent: sofa })
  for (const side of [-1, 1]) k.soft(1.45, 0.14, 0.78, 0.06, '#d48a6e', side * 0.74, 0.6, 0.06, { parent: sofa })
  k.soft(0.48, 0.42, 0.14, 0.06, C.mustard, -1.1, 0.85, -0.2, { parent: sofa, rz: 0.15, rx: -0.25 })
  k.soft(0.48, 0.42, 0.14, 0.06, C.teal, 1.1, 0.85, -0.2, { parent: sofa, rz: -0.15, rx: -0.25 })
  k.soft(0.42, 0.38, 0.13, 0.06, C.cream, 0.6, 0.84, -0.16, { parent: sofa, rz: -0.08, rx: -0.3 })
  k.soft(0.5, 0.06, 0.95, 0.03, C.sage, -1.6, 0.9, 0.05, { parent: sofa }) // knitted blanket over the arm
  for (const [lx, lz] of [[-1.5, -0.4], [1.5, -0.4], [-1.5, 0.4], [1.5, 0.4]]) {
    k.cyl(0.035, 0.025, 0.12, C.darkWood, lx, 0.06, lz, { parent: sofa, shadow: false }, 6)
  }

  const table = k.at(-6.5, -3.7)
  k.cyl(0.62, 0.62, 0.06, C.oak, 0, 0.42, 0, { parent: table }, 28)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    k.cyl(0.03, 0.02, 0.4, C.walnut, Math.cos(a) * 0.4, 0.2, Math.sin(a) * 0.4, { parent: table, rz: Math.cos(a) * 0.12, rx: -Math.sin(a) * 0.12 }, 6)
  }
  mug(k, table, 0.2, 0.45, 0.15, C.cream)
  mug(k, table, -0.25, 0.45, 0.2, C.teal, 2)
  books(k, table, -0.05, 0.45, -0.25, 0.3, 3)
  smallPlant(k, 0.28, 0.45, -0.2, 0.55, 'succulent')

  const chair = k.at(-9.3, -3.2, 1.7)
  k.soft(0.95, 0.38, 0.85, 0.08, C.mustard, 0, 0.32, 0, { parent: chair })
  k.soft(0.95, 0.6, 0.22, 0.09, C.mustard, 0, 0.72, -0.36, { parent: chair, rx: -0.12 })
  for (const side of [-1, 1]) k.soft(0.18, 0.42, 0.8, 0.07, C.mustard, side * 0.48, 0.55, 0, { parent: chair })
  k.soft(0.34, 0.32, 0.12, 0.05, C.terracotta, 0, 0.66, -0.2, { parent: chair, rx: -0.3 })
  for (const [lx, lz] of [[-0.38, -0.32], [0.38, -0.32], [-0.38, 0.32], [0.38, 0.32]]) {
    k.cyl(0.03, 0.02, 0.14, C.walnut, lx, 0.07, lz, { parent: chair, shadow: false }, 6)
  }

  // Reading lamp: tripod and a fabric shade that glows at night
  const lamp = k.at(-9.9, -5.2)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    k.cyl(0.018, 0.018, 1.5, C.walnut, Math.cos(a) * 0.14, 0.74, Math.sin(a) * 0.14, { parent: lamp, rz: Math.cos(a) * 0.18, rx: -Math.sin(a) * 0.18 }, 6)
  }
  k.add(new CylinderGeometry(0.22, 0.3, 0.36, 20, 1, true), '#ffffff', 0, 1.62, 0, { parent: lamp, mat: 'shade' })
  room.loungeLamp.set(-9.9, 1.55, -5.2)
  room.lampGlows.push(new Vector3(-9.9, 1.62, -5.2))

  monstera(k, -10.3, -1.8)
  tallPlant(k, -4.55, -4.55, 0.7)
  poster(k, ATLAS.posterSunset, 0.9, 1.35, -9.6, 2.45, ROOM.back + 0.01)
  sign(k, ATLAS.signDescanso, -6.5, 4.12, ROOM.back + 0.01)
}

function centre(k: Kit, room: Room) {
  const { back } = ROOM
  // Window seat with cushions
  const bench = k.at(0, back + 0.42)
  k.box(3.1, 0.42, 0.7, C.oak, 0, 0.21, 0, { parent: bench })
  k.soft(3.0, 0.12, 0.62, 0.05, C.sage, 0, 0.48, 0, { parent: bench })
  k.soft(0.45, 0.4, 0.13, 0.06, C.rose, -1.1, 0.7, -0.22, { parent: bench, rx: -0.2, rz: 0.1 })
  k.soft(0.45, 0.4, 0.13, 0.06, C.mustard, 1.15, 0.7, -0.22, { parent: bench, rx: -0.2, rz: -0.1 })
  k.soft(0.35, 0.08, 0.3, 0.03, C.cream, 0.3, 0.58, 0.05, { parent: bench }) // folded throw
  books(k, bench, -0.35, 0.54, 0.1, 0.25, 6)

  // Credenza with a record player under the clock
  const credenza = k.at(-3.25, back + 0.3)
  k.box(2.3, 0.7, 0.55, C.walnut, 0, 0.45, 0, { parent: credenza })
  for (const x of [-0.575, 0, 0.575]) k.box(0.02, 0.55, 0.01, C.darkWood, x, 0.45, 0.28, { parent: credenza, shadow: false })
  for (const [lx, lz] of [[-1.05, -0.2], [1.05, -0.2], [-1.05, 0.2], [1.05, 0.2]]) {
    k.cyl(0.025, 0.018, 0.1, C.darkWood, lx, 0.05, lz, { parent: credenza, shadow: false }, 6)
  }
  k.box(0.55, 0.1, 0.42, C.cream, -0.5, 0.85, 0, { parent: credenza, mat: 'glossy' })
  k.add(new CircleGeometry(0.18, 32), '#ffffff', -0.55, 0.905, 0, { parent: credenza, mat: 'prints', atlas: ATLAS.vinyl, rx: -Math.PI / 2, shadow: false })
  k.box(0.22, 0.38, 0.2, C.charcoal, 0.25, 0.99, 0, { parent: credenza })
  k.cyl(0.06, 0.06, 0.01, '#55585f', 0.25, 1.05, 0.101, { parent: credenza, rx: Math.PI / 2, shadow: false }, 12)
  smallPlant(k, 0.8, 0.8, 0, 0.7)

  // Clock with real hands (kept separate: they move)
  const clock = k.at(-3.25, back + 0.03, 0, 2.75)
  k.add(new CircleGeometry(0.42, 48), '#ffffff', 0, 0, 0.02, { parent: clock, mat: 'prints', atlas: ATLAS.clock, shadow: false })
  k.add(new TorusGeometry(0.43, 0.035, 8, 48), C.walnut, 0, 0, 0.02, { parent: clock, shadow: false })
  room.hourHand.position.set(0, 0, 0.04)
  room.minuteHand.position.set(0, 0, 0.05)
  clock.add(room.hourHand, room.minuteHand)
  k.box(0.045, 0.24, 0.012, C.charcoal, 0, 0.09, 0, { parent: room.hourHand, shadow: false })
  k.box(0.03, 0.36, 0.012, C.charcoal, 0, 0.15, 0, { parent: room.minuteHand, shadow: false })
  k.cyl(0.025, 0.025, 0.02, C.terracotta, 0, 0, 0.06, { parent: clock, rx: Math.PI / 2, shadow: false }, 10)

  // Bookshelf
  const shelf = k.at(3.25, back + 0.22)
  const shelfH = 2.9
  k.box(0.06, shelfH, 0.4, C.oak, -1.2, shelfH / 2, 0, { parent: shelf })
  k.box(0.06, shelfH, 0.4, C.oak, 1.2, shelfH / 2, 0, { parent: shelf })
  k.box(2.46, 0.02, 0.4, C.oak, 0, shelfH, 0, { parent: shelf })
  for (let i = 0; i < 5; i++) {
    const y = 0.08 + i * 0.68
    k.box(2.4, 0.04, 0.38, C.oak, 0, y, 0, { parent: shelf })
    if (i === 4) continue
    books(k, shelf, i % 2 ? -0.35 : 0.3, y + 0.02, 0.02, 1.3, i * 7)
    if (i === 1) smallPlant(k, 0.85, y + 0.02, 0, 0.6)
    if (i === 2) k.ball(0.14, C.teal, -0.85, y + 0.2, 0, { parent: shelf }, 14) // globe
    if (i === 3) {
      k.cyl(0.06, 0.08, 0.2, C.mustard, 0.8, y + 0.12, 0, { parent: shelf, mat: 'glossy' }, 10) // little trophy
      k.ball(0.07, C.mustard, 0.8, y + 0.27, 0, { parent: shelf, mat: 'glossy' }, 10)
    }
  }
  // Trailing plant on top
  smallPlant(k, -0.7, shelfH, 0, 0.7)
  for (let i = 0; i < 5; i++) k.ball(0.06, C.leaf, -0.75 + (i % 2) * 0.1, shelfH - 0.1 - i * 0.12, 0.16, { parent: shelf, shadow: false }, 6)

  smallPlant(k, -1.85, 0, back + 0.4, 1.1)
  smallPlant(k, 1.85, 0, back + 0.4, 1.1)
}

function leisure(k: Kit, room: Room) {
  k.print(3.8, 3.8, ATLAS.rugPlay, 6.6, 0.012, -3.9, { rx: -Math.PI / 2 })

  // Arcade cabinet
  const arcade = k.at(9.9, -5.2, -0.6)
  k.box(0.8, 1.9, 0.75, '#2c2f5a', 0, 0.95, 0, { parent: arcade })
  k.box(0.82, 0.05, 0.4, '#ff5c8a', 0, 1.0, 0.36, { parent: arcade, rx: 0.3, shadow: false })
  k.print(0.62, 0.52, ATLAS.arcadeScreen, 0, 1.35, 0.38, { parent: arcade, mat: 'screen', rx: -0.18 })
  k.print(0.78, 0.22, ATLAS.arcadeMarquee, 0, 1.78, 0.38, { parent: arcade, mat: 'screen' })
  for (const [bx, color] of [[-0.18, '#ffd166'], [0, '#4ee6a8'], [0.15, '#5cc8ff']] as const) {
    k.cyl(0.03, 0.03, 0.03, color, bx, 1.07, 0.47, { parent: arcade, mat: 'glossy', rx: 0.3, shadow: false }, 8)
  }
  k.cyl(0.012, 0.012, 0.1, C.charcoal, -0.3, 1.1, 0.45, { parent: arcade, shadow: false }, 6)
  k.ball(0.03, '#e04848', -0.3, 1.16, 0.45, { parent: arcade, mat: 'glossy', shadow: false }, 8)
  room.lampGlows.push(new Vector3(9.9, 1.4, -5.2).add(new Vector3(Math.sin(-0.6), 0, Math.cos(-0.6)).multiplyScalar(0.45)))

  // Beanbags around a low games table
  for (const [x, z, color] of [[5.4, -3.2, C.teal], [7.8, -3.1, C.terracotta], [6.6, -2.4, C.mustard]] as const) {
    k.ball(0.48, color, x, 0.3, z, { s: [1, 0.62, 1] }, 14)
    k.ball(0.3, color, x, 0.38, z - 0.28, { s: [1.2, 0.9, 0.7] }, 10)
  }
  const games = k.at(6.6, -4.3)
  k.cyl(0.55, 0.55, 0.05, C.oak, 0, 0.34, 0, { parent: games }, 24)
  k.cyl(0.08, 0.12, 0.32, C.walnut, 0, 0.16, 0, { parent: games }, 10)
  k.print(0.5, 0.5, ATLAS.boardGame, 0, 0.368, 0, { parent: games, rx: -Math.PI / 2, ry: 0.3 })
  for (let i = 0; i < 8; i++) {
    const px = -0.18 + (i % 4) * 0.12
    const pz = i < 4 ? -0.18 : 0.18
    k.cyl(0.022, 0.022, 0.02, i < 4 ? C.cream : C.charcoal, px, 0.38, pz, { parent: games, mat: 'glossy', shadow: false }, 10)
  }
  mug(k, games, 0.38, 0.365, 0.2, C.mustard, 1)

  // Dartboard
  const dart = k.at(9.6, ROOM.back + 0.02, 0, 2.55)
  k.cyl(0.38, 0.38, 0.05, C.darkWood, 0, 0, 0.02, { parent: dart, rx: Math.PI / 2, shadow: false }, 32)
  k.add(new CircleGeometry(0.33, 40), '#ffffff', 0, 0, 0.05, { parent: dart, mat: 'prints', atlas: ATLAS.dartboard, shadow: false })
  for (const [dx, dy] of [[0.05, 0.08], [-0.1, -0.04], [0.02, -0.15]]) {
    k.cyl(0.006, 0.006, 0.12, C.metal, dx, dy, 0.11, { parent: dart, rx: Math.PI / 2, shadow: false }, 5)
    k.add(new ConeGeometry(0.025, 0.05, 4), '#e04848', dx, dy, 0.17, { parent: dart, rx: Math.PI / 2, shadow: false })
  }

  smallPlant(k, 4.7, 0, -2.3, 1.3)
  tallPlant(k, 10.4, -2.0, 0.9)
  poster(k, ATLAS.posterLeaf, 0.85, 1.25, ROOM.halfWidth - 0.01, 2.4, -3.6, -Math.PI / 2)
  sign(k, ATLAS.signOcio, 6.5, 4.12, ROOM.back + 0.01)
}

function cafe(k: Kit, room: Room) {
  const W = ROOM.halfWidth
  const wallX = -W
  // Counter along the left wall (local frame: x into the room, z along the wall)
  const counter = k.at(wallX + 0.42, 3.3, 0)
  k.box(0.8, 0.9, 4.2, C.sage, 0, 0.45, 0, { parent: counter })
  k.box(0.9, 0.06, 4.3, C.cream, 0.03, 0.93, 0, { parent: counter, mat: 'glossy' })
  for (const z of [-1.4, 0, 1.4]) {
    k.box(0.01, 0.7, 1.3, '#8ea98a', 0.405, 0.45, z, { parent: counter, shadow: false })
    k.box(0.03, 0.03, 0.25, C.metal, 0.42, 0.72, z, { parent: counter, mat: 'glossy', shadow: false })
  }
  // Espresso machine
  k.soft(0.45, 0.5, 0.42, 0.04, '#b9473d', 0, 1.21, -1.5, { parent: counter, mat: 'glossy' })
  k.box(0.3, 0.03, 0.2, C.metal, 0.12, 1.0, -1.5, { parent: counter, mat: 'glossy', shadow: false })
  k.cyl(0.03, 0.03, 0.1, C.metal, 0.2, 1.24, -1.5, { parent: counter, mat: 'glossy', shadow: false }, 8)
  mug(k, counter, 0.15, 0.96, -1.35, C.white)
  mug(k, counter, 0.15, 0.96, -1.65, C.white)
  // Kettle, fruit bowl, jars
  k.cyl(0.11, 0.14, 0.24, '#7fbfae', 0.05, 1.08, -0.65, { parent: counter, mat: 'glossy' }, 14)
  k.cyl(0.02, 0.03, 0.14, '#7fbfae', 0.2, 1.12, -0.65, { parent: counter, mat: 'glossy', rz: -0.9, shadow: false }, 6)
  k.add(new SphereGeometry(0.22, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), C.cream, 0.05, 1.18, 0.15, { parent: counter, mat: 'glossy' })
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    k.ball(0.075, C.orange, 0.05 + Math.cos(a) * 0.1, 1.08 + (i % 2) * 0.05, 0.15 + Math.sin(a) * 0.1, { parent: counter, shadow: false }, 10)
  }
  for (let i = 0; i < 4; i++) {
    k.cyl(0.07, 0.07, 0.2 + (i % 2) * 0.06, '#d8e6e3', -0.15, 1.06 + (i % 2) * 0.03, 0.9 + i * 0.2, { parent: counter, mat: 'glossy', shadow: false }, 10)
    k.cyl(0.072, 0.072, 0.03, C.oak, -0.15, 1.18 + (i % 2) * 0.06, 0.9 + i * 0.2, { parent: counter, shadow: false }, 10)
  }
  // Open shelf with mugs and a trailing plant, chalkboard above
  k.box(0.3, 0.05, 3.6, C.oak, 0.15 - 0.42 + 0.15, 2.1, 0, { parent: counter })
  BOOK_COLORS.slice(0, 7).forEach((color, i) => mug(k, counter, -0.1, 2.125, -1.5 + i * 0.32, color, Math.PI / 2))
  smallPlant(k, -0.12, 2.125, 1.55, 0.6)
  for (let i = 0; i < 4; i++) k.ball(0.06, C.leaf, -0.05, 2.0 - i * 0.12, 1.62 + (i % 2) * 0.06, { parent: counter, shadow: false }, 6)
  poster(k, ATLAS.chalkboard, 1.7, 1.06, wallX + 0.01, 3.05, 3.3, Math.PI / 2)
  sign(k, ATLAS.signCafe, wallX + 0.01, 4.12, 3.3, Math.PI / 2)

  // Retro fridge
  const fridge = k.at(wallX + 0.45, 6.2)
  k.soft(0.8, 1.9, 0.78, 0.12, '#a9d6c4', 0, 0.95, 0, { parent: fridge, mat: 'glossy', ry: Math.PI / 2 })
  k.box(0.02, 0.02, 0.72, '#7fae9c', 0.4, 1.25, 0, { parent: fridge, shadow: false })
  k.box(0.04, 0.35, 0.04, C.metal, 0.42, 1.5, -0.25, { parent: fridge, mat: 'glossy', shadow: false })
  smallPlant(k, wallX + 0.45, 1.9, 6.2, 0.6)

  // Bistro table, two chairs and a pendant lamp
  const tx = -8.5
  const tz = 3.3
  const table = k.at(tx, tz)
  k.cyl(0.5, 0.5, 0.05, C.white, 0, 0.76, 0, { parent: table, mat: 'glossy' }, 28)
  k.cyl(0.04, 0.04, 0.72, C.charcoal, 0, 0.38, 0, { parent: table }, 8)
  k.cyl(0.25, 0.28, 0.03, C.charcoal, 0, 0.015, 0, { parent: table, shadow: false }, 16)
  mug(k, table, 0.15, 0.785, 0.1, C.terracotta)
  k.cyl(0.11, 0.11, 0.015, C.white, -0.15, 0.79, -0.1, { parent: table, mat: 'glossy', shadow: false }, 16) // plate
  for (let i = 0; i < 3; i++) k.cyl(0.02, 0.02, 0.16, '#d9a65a', -0.15 + i * 0.03 - 0.03, 0.81, -0.1, { parent: table, rz: Math.PI / 2, ry: i * 0.4, shadow: false }, 6) // churros
  for (const side of [-1, 1]) {
    const chair = k.at(tx, tz + side * 0.75, side < 0 ? 0 : Math.PI)
    k.cyl(0.22, 0.22, 0.05, C.oak, 0, 0.48, 0, { parent: chair }, 16)
    k.soft(0.44, 0.4, 0.05, 0.02, C.oak, 0, 0.75, -0.2, { parent: chair })
    for (const [lx, lz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) {
      k.cyl(0.018, 0.015, 0.47, C.charcoal, lx, 0.235, lz, { parent: chair, shadow: false }, 6)
    }
  }
  const lampY = 2.6
  k.cyl(0.006, 0.006, ROOM.height - lampY, C.charcoal, tx, (ROOM.height + lampY) / 2, tz, { shadow: false }, 4)
  k.add(new SphereGeometry(0.3, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#ffffff', tx, lampY - 0.05, tz, { mat: 'shade', shadow: false })
  k.ball(0.06, '#ffffff', tx, lampY - 0.1, tz, { mat: 'bulb', shadow: false }, 8)
  room.cafeLamp.set(tx, lampY - 0.2, tz)
  room.lampGlows.push(new Vector3(tx, lampY - 0.15, tz))

  tallPlant(k, -10.35, 0.6, 0.85)
}

function pingPong(k: Kit) {
  const W = ROOM.halfWidth
  const t = k.at(8.4, 4.2)
  const top = 0.72
  k.box(1.4, 0.05, 2.5, '#2f6f5e', 0, top, 0, { parent: t })
  k.box(1.4, 0.003, 0.025, C.white, 0, top + 0.027, 1.24, { parent: t, shadow: false })
  k.box(1.4, 0.003, 0.025, C.white, 0, top + 0.027, -1.24, { parent: t, shadow: false })
  for (const x of [-0.69, 0, 0.69]) k.box(0.02, 0.003, 2.5, C.white, x, top + 0.027, 0, { parent: t, shadow: false })
  k.box(1.5, 0.14, 0.012, '#e8e8e8', 0, top + 0.1, 0, { parent: t })
  for (const x of [-0.75, 0.75]) k.cyl(0.012, 0.012, 0.18, C.charcoal, x, top + 0.08, 0, { parent: t, shadow: false }, 6)
  for (const [lx, lz] of [[-0.6, -1.1], [0.6, -1.1], [-0.6, 1.1], [0.6, 1.1]]) {
    k.box(0.05, top - 0.03, 0.05, C.charcoal, lx, (top - 0.03) / 2, lz, { parent: t, shadow: false })
  }
  for (const [px, pz, color, ry] of [[0.3, 0.8, '#c8352e', 0.4], [-0.35, -0.7, C.charcoal, 2.5]] as const) {
    k.cyl(0.08, 0.08, 0.015, color, px, top + 0.035, pz, { parent: t, shadow: false }, 16)
    k.box(0.03, 0.015, 0.12, C.oak, px + Math.sin(ry) * 0.12, top + 0.035, pz + Math.cos(ry) * 0.12, { parent: t, ry, shadow: false })
  }
  k.ball(0.02, C.white, 0.1, top + 0.045, 0.3, { parent: t, shadow: false }, 8)

  tallPlant(k, W - 0.55, 1.0, 0.85)
  smallPlant(k, W - 0.4, 0, 7.6, 1.4)
  poster(k, ATLAS.posterSunset, 0.8, 1.2, W - 0.01, 2.3, 7.4, -Math.PI / 2)
  sign(k, ATLAS.signPingPong, W - 0.01, 4.12, 4.2, -Math.PI / 2)
}

/** Front of the room, between the camera and the mascots: kept low so it never hides them. */
function foreground(k: Kit) {
  // Low planter with geraniums: frames the scene without hiding anyone
  const planter = k.at(0, 6.4)
  k.box(3.4, 0.26, 0.42, C.oak, 0, 0.13, 0, { parent: planter })
  k.box(3.3, 0.02, 0.34, '#4a3426', 0, 0.265, 0, { parent: planter, shadow: false })
  for (let i = 0; i < 11; i++) {
    const x = -1.5 + i * 0.3
    k.ball(0.12, i % 2 ? C.leaf : C.leafDark, x, 0.33, (i % 3) * 0.04 - 0.04, { parent: planter, s: [1, 0.75, 1] }, 8)
    for (let f = 0; f < 2; f++) {
      k.ball(0.032, i % 4 === 1 ? '#f2f0ea' : '#d8343a', x + (f ? 0.05 : -0.04), 0.43 + f * 0.03, f ? 0.03 : -0.03, { parent: planter, shadow: false }, 6)
    }
  }
  // Two armchairs turned towards the mascots, as if someone watches the team work
  for (const side of [-1, 1]) {
    const chair = k.at(side * 4.6, 6.6, Math.PI - side * 0.5)
    const color = side < 0 ? C.teal : C.terracotta
    k.soft(0.95, 0.38, 0.85, 0.08, color, 0, 0.32, 0, { parent: chair })
    k.soft(0.95, 0.6, 0.22, 0.09, color, 0, 0.72, -0.36, { parent: chair, rx: -0.12 })
    for (const s of [-1, 1]) k.soft(0.18, 0.42, 0.8, 0.07, color, s * 0.48, 0.55, 0, { parent: chair })
    for (const [lx, lz] of [[-0.38, -0.32], [0.38, -0.32], [-0.38, 0.32], [0.38, 0.32]]) {
      k.cyl(0.03, 0.02, 0.14, C.walnut, lx, 0.07, lz, { parent: chair, shadow: false }, 6)
    }
    const side_table = k.at(side * 5.7, 6.0)
    k.cyl(0.28, 0.28, 0.04, C.oak, 0, 0.52, 0, { parent: side_table }, 20)
    k.cyl(0.04, 0.06, 0.5, C.walnut, 0, 0.25, 0, { parent: side_table }, 8)
    mug(k, side_table, 0.08, 0.54, 0.05, C.cream)
    smallPlant(k, -0.1 * side, 0.54, -0.1, 0.5, 'succulent')
    tallPlant(k, side * 7.2, 7.4, 1.0)
  }
}

/** Strings of warm bulbs hanging between the beams. */
function stringLights(k: Kit, room: Room) {
  const { halfWidth: W, height: H } = ROOM
  for (const z of [-4.2, -1.2, 2.2, 5.6]) {
    const points: Vector3[] = []
    const x0 = -W + 0.4
    const x1 = W - 0.4
    const sags = 3
    for (let i = 0; i <= 60; i++) {
      const t = i / 60
      const x = x0 + (x1 - x0) * t
      const local = (t * sags) % 1
      points.push(new Vector3(x, H - 0.25 - Math.sin(local * Math.PI) * 0.55, z + Math.sin(t * 9) * 0.05))
    }
    const curve = new CatmullRomCurve3(points)
    k.add(new TubeGeometry(curve, 120, 0.008, 3, false), '#3a3330', 0, 0, 0, { shadow: false })
    for (let i = 1; i < 28; i++) {
      const p = curve.getPoint(i / 28)
      p.y -= 0.05
      k.ball(0.04, '#ffffff', p.x, p.y, p.z, { mat: 'bulb', shadow: false }, 6)
      room.bulbs.push(p)
    }
  }
}

/** Sunbeams through the windows and the bright patches they leave on the floor. */
function sunbeams(k: Kit) {
  const { back, sill, lintel } = ROOM
  const reach = 1.15 // floor distance per metre of height: light comes in at about 40°
  const quad = (a: Vector3, b: Vector3, c: Vector3, d: Vector3, u0: number, u1: number) => {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array([...a.toArray(), ...b.toArray(), ...c.toArray(), ...d.toArray()]), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3))
    g.setAttribute('uv', new BufferAttribute(new Float32Array([u0, 1, u1, 1, u1, 0, u0, 0]), 2))
    g.setIndex([0, 2, 1, 0, 3, 2])
    return g
  }
  for (const [x0, x1] of WINDOWS) {
    const top = lintel - 0.15
    const zTop = back - 0.2
    const zFloorNear = back + sill * reach
    const zFloorFar = back + lintel * reach
    // Beam: from the top of the window down to the far edge of the patch
    k.add(quad(new Vector3(x0, top, zTop), new Vector3(x1, top, zTop), new Vector3(x1, 0.02, zFloorFar), new Vector3(x0, 0.02, zFloorFar), 0, 0.5), '#ffffff', 0, 0, 0, { mat: 'rays', shadow: false })
    // Patch on the floor
    k.add(quad(new Vector3(x0, 0.015, zFloorNear), new Vector3(x1, 0.015, zFloorNear), new Vector3(x1, 0.015, zFloorFar), new Vector3(x0, 0.015, zFloorFar), 0.5, 1), '#ffffff', 0, 0, 0, { mat: 'rays', shadow: false })
  }
}

/** Builds the whole office. Geometry is merged per material; dispose `geometries` when done. */
export function buildRoom(mats: RoomMaterials): Room {
  const root = new Group()
  root.name = 'office-room'
  const room: Room = {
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

  walls(k)
  // The mascots' own rug: an ellipse under the arc of pedestals
  k.add(new CircleGeometry(1, 64), '#ffffff', 0, 0.01, 1.5, { mat: 'prints', atlas: ATLAS.rugCenter, rx: -Math.PI / 2, s: [6.4, 3.6, 1], shadow: false })
  lounge(k, room)
  centre(k, room)
  leisure(k, room)
  cafe(k, room)
  pingPong(k)
  foreground(k)
  stringLights(k, room)
  sunbeams(k)

  room.geometries = bakeStatic(root, new Set<Object3D>([room.hourHand, room.minuteHand]))
  // Sunbeams are light, not matter: they neither cast nor receive shadows.
  root.traverse((o) => {
    if (o instanceof Mesh && o.material === mats.rays) o.receiveShadow = false
  })
  return room
}
