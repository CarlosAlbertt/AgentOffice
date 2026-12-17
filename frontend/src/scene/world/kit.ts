import {
  type Vector3,
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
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
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { type Rect, mapToAtlas } from './atlas'

// Modelling kit for the office: simple shapes painted per vertex and merged per material later, so
// a whole floor of furniture costs a handful of draw calls. Small reusable pieces live here too.

export interface WorldMaterials {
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
  /** The departments' atlas: rugs, wallpapers, pictures. */
  decor: Material
  /** The same atlas, self-lit: screens and LEDs. */
  decorGlow: Material
  /** Window panes and glass partitions: see-through, coloured per vertex. */
  glass: Material
  /** City windows: look like the facade by day, light up warm at night. */
  windows: Material
}

export type MatName = keyof WorldMaterials

/** What one floor of the building collects while it is built: its group and its lights. */
export interface LevelOut {
  level: number
  group: Group
  /** String-light bulbs and lamp glows, in the floor's own coordinates. */
  bulbs: Vector3[]
  lampGlows: Vector3[]
}

export interface Opts {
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

export function paint(geometry: BufferGeometry, color: string): BufferGeometry {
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
export class Kit {
  readonly mats: WorldMaterials
  readonly root: Group

  constructor(mats: WorldMaterials, root: Group) {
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

export const C = {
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

export const BOOK_COLORS = ['#c8765a', '#3f8f8b', '#dca945', '#6b5b95', '#9db59a', '#b94a48', '#e8dcc6', '#355c7d', '#f2a65a']

// ---------- small furniture ----------

export function smallPlant(k: Kit, x: number, y: number, z: number, scale = 1, kind: 'bush' | 'succulent' = 'bush', parent: Object3D = k.root) {
  const g = k.at(x, z, 0, y, parent)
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

export function tallPlant(k: Kit, x: number, z: number, scale = 1, parent: Object3D = k.root) {
  const g = k.at(x, z, 0, 0, parent)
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

export function monstera(k: Kit, x: number, z: number) {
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

export function books(k: Kit, parent: Object3D, x: number, y: number, z: number, length: number, seed: number) {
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

export function mug(k: Kit, parent: Object3D, x: number, y: number, z: number, color: string, ry = 0) {
  k.cyl(0.05, 0.045, 0.1, color, x, y + 0.05, z, { parent, mat: 'glossy', shadow: false }, 12)
  k.add(new TorusGeometry(0.03, 0.009, 6, 10), color, x + Math.cos(ry) * 0.055, y + 0.05, z - Math.sin(ry) * 0.055, {
    parent,
    mat: 'glossy',
    ry,
    shadow: false,
  })
}

export function poster(k: Kit, rect: Rect, w: number, h: number, x: number, y: number, z: number, ry = 0) {
  const g = k.at(x, z, ry, y)
  k.box(w + 0.1, h + 0.1, 0.04, C.walnut, 0, 0, 0.02, { parent: g, shadow: false })
  k.print(w, h, rect, 0, 0, 0.045, { parent: g })
}

export function sign(k: Kit, rect: Rect, x: number, y: number, z: number, ry = 0) {
  const g = k.at(x, z, ry, y)
  k.print(1.4, 0.35, rect, 0, 0, 0.03, { parent: g })
  k.box(1.46, 0.41, 0.04, C.darkWood, 0, 0, 0.005, { parent: g, shadow: false })
}

