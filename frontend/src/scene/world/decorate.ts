import { ConeGeometry, type Group, type Object3D, TorusGeometry } from 'three'
import { type DecorSlot, HALF_DEPTH, type Rect as FloorRect, type RoomLayout, WALL_THICKNESS } from '../../domain/building'
import { DECOR, type Rect } from './atlas'
import { BOOK_COLORS, C, type Kit, mug, smallPlant, tallPlant } from './kit'
import type { Theme, ThemeId } from './themes'

// Each department's room, furnished in its own style. The plan (domain/building) reserves a few
// corners per room and blocks them for walking; this file fills them. Pieces in the "back" corners
// may be tall (they stand against a wall away from the camera); "front" pieces stay low so they
// never hide the desks.

const SILL = 0.9
const LINTEL = 2.4
const WALL_TOP = 3
const FACE = WALL_THICKNESS / 2
const quiet = { shadow: false }

type Slots = Partial<Record<DecorSlot, FloorRect>>

/** A local frame on a reserved corner: origin at its centre on the floor, facing the camera (+z). */
function slot(k: Kit, r: FloorRect | undefined): { g: Group; w: number; d: number } | null {
  if (!r) return null
  return { g: k.at((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2), w: r.x1 - r.x0, d: r.z1 - r.z0 }
}

/** Covers a wall with a printed pattern at a constant scale, in tiles of about a metre. */
function wallpaper(k: Kit, rect: Rect, x0: number, x1: number, y0: number, y1: number, z: number) {
  const perMetre = rect.h / 1.5
  const n = Math.max(1, Math.round((x1 - x0) / 1.0))
  const tw = (x1 - x0) / n
  const th = y1 - y0
  const sub = { x: rect.x, y: rect.y, w: Math.min(rect.w, tw * perMetre), h: Math.min(rect.h, th * perMetre) }
  for (let i = 0; i < n; i++) k.print(tw, th, sub, x0 + tw * (i + 0.5), (y0 + y1) / 2, z, { mat: 'decor' })
}

/** Wainscot: painted panels with grooves and a rail, on one face of a wall. */
function wainscot(k: Kit, theme: Theme, axis: 'x' | 'z', from: number, to: number, fixed: number, inward: 1 | -1, height: number) {
  const len = to - from
  const mid = (from + to) / 2
  const at = fixed + inward * 0.012
  const railAt = fixed + inward * 0.03
  if (axis === 'x') {
    k.box(len, height, 0.02, theme.panel, mid, height / 2, at, quiet)
    k.box(len, 0.04, 0.05, theme.rail, mid, height + 0.02, railAt, quiet)
    for (let x = from + 0.45; x < to - 0.2; x += 0.45) k.box(0.02, height - 0.12, 0.012, theme.rail, x, height / 2, at + inward * 0.012, quiet)
  } else {
    k.box(0.02, height, len, theme.panel, at, height / 2, mid, quiet)
    k.box(0.05, 0.04, len, theme.rail, railAt, height + 0.02, mid, quiet)
    for (let z = from + 0.45; z < to - 0.2; z += 0.45) k.box(0.012, height - 0.12, 0.02, theme.rail, at + inward * 0.012, height / 2, z, quiet)
  }
}

/** Rug, wall panels and wallpaper: what makes a room look like this department's. */
export function dressRoom(k: Kit, room: RoomLayout, theme: Theme) {
  const { x0, x1, z0, z1 } = room.bounds
  const cx = (x0 + x1) / 2
  const cz = (z0 + z1) / 2
  k.print(x1 - x0 - 0.75, z1 - z0 - 0.75, theme.rug, cx, 0.006, cz, { rx: -Math.PI / 2, mat: 'decor' })

  const H = HALF_DEPTH
  const height = room.row === 'back' ? 0.78 : 0.74
  wainscot(k, theme, 'z', z0 + FACE, z1 - FACE, x0 + FACE, 1, height)
  wainscot(k, theme, 'z', z0 + FACE, z1 - FACE, x1 - FACE, -1, height)
  if (room.row === 'back') {
    // Back wall: panels below the sill, wallpaper on the piers and above the window.
    const wall = -H + FACE
    wainscot(k, theme, 'x', x0 + FACE, x1 - FACE, wall, 1, SILL - 0.06)
    wallpaper(k, theme.wallpaper, x0 + FACE, cx - 1.3, SILL, LINTEL, wall + 0.008)
    wallpaper(k, theme.wallpaper, cx + 1.3, x1 - FACE, SILL, LINTEL, wall + 0.008)
    wallpaper(k, theme.wallpaper, x0 + FACE, x1 - FACE, LINTEL, WALL_TOP - 0.02, wall + 0.008)
  } else {
    // Front rooms: the corridor wall faces the camera; panels either side of the door.
    const wall = z0 + FACE
    wainscot(k, theme, 'x', x0 + FACE, room.door.x - 0.65, wall, 1, height)
    wainscot(k, theme, 'x', room.door.x + 0.65, x1 - FACE, wall, 1, height)
  }
}

// ---------- reusable pieces ----------

function bookcase(k: Kit, g: Object3D, w: number, h: number, d: number, wood: string, books: string[], seed: number) {
  const shelves = Math.max(2, Math.round(h / 0.42))
  const step = (h - 0.08) / shelves
  k.box(w, h, 0.03, wood, 0, h / 2, -d / 2 + 0.015, { parent: g })
  for (const s of [-1, 1]) k.box(0.04, h, d, wood, s * (w / 2 - 0.02), h / 2, 0, { parent: g })
  for (let i = 0; i <= shelves; i++) k.box(w, 0.035, d, wood, 0, 0.04 + i * step, 0, { parent: g, shadow: i === shelves })
  for (let i = 0; i < shelves; i++) {
    let x = -w / 2 + 0.07
    let j = seed + i * 5
    const end = w / 2 - 0.07 - (i % 2 ? 0.3 : 0)
    while (x < end) {
      const t = 0.045 + ((j * 37) % 5) * 0.008
      const bh = Math.min(step - 0.08, 0.22 + ((j * 53) % 5) * 0.025)
      k.box(t, bh, d * 0.7, books[j % books.length], x + t / 2, 0.06 + i * step + bh / 2, 0.02, { parent: g, shadow: false })
      x += t + 0.005
      j++
    }
  }
}

function cabinet(k: Kit, g: Object3D, w: number, h: number, d: number, body: string, handle: string, doors = 3) {
  k.box(w, h - 0.06, d, body, 0, (h - 0.06) / 2 + 0.06, 0, { parent: g })
  k.box(w + 0.04, 0.03, d + 0.03, body, 0, h + 0.015, 0.005, { parent: g, shadow: false })
  for (let i = 0; i < doors; i++) {
    const x = -w / 2 + (w / doors) * (i + 0.5)
    k.box(w / doors - 0.04, h - 0.16, 0.01, body, x, h / 2 + 0.02, d / 2 + 0.004, { parent: g, shadow: false })
    k.box(0.02, 0.1, 0.02, handle, x + (i % 2 ? -1 : 1) * (w / doors / 2 - 0.08), h / 2 + 0.1, d / 2 + 0.02, { parent: g, mat: 'glossy', shadow: false })
  }
  for (const s of [-1, 1]) k.box(0.04, 0.06, d - 0.06, C.charcoal, s * (w / 2 - 0.06), 0.03, 0, { parent: g, shadow: false })
}

function standBoard(k: Kit, g: Object3D, w: number, h: number, y: number, picture: Rect, frameColor: string) {
  k.box(w + 0.06, h + 0.06, 0.04, frameColor, 0, y, 0, { parent: g })
  k.print(w, h, picture, 0, y, 0.022, { parent: g, mat: 'decor' })
  for (const s of [-1, 1]) {
    k.box(0.04, y + h / 2, 0.04, frameColor, s * (w / 2 + 0.05), (y + h / 2) / 2, -0.03, { parent: g, shadow: false })
    k.box(0.05, 0.03, 0.4, frameColor, s * (w / 2 + 0.05), 0.015, -0.03, { parent: g, shadow: false })
  }
}

function pouf(k: Kit, g: Object3D, x: number, z: number, color: string, r = 0.22) {
  k.cyl(r, r * 0.95, 0.34, color, x, 0.17, z, { parent: g }, 16)
  k.cyl(r * 0.96, r * 0.96, 0.02, color, x, 0.345, z, { parent: g, shadow: false }, 16)
  k.add(new TorusGeometry(r * 0.98, 0.02, 6, 20), C.cream, x, 0.18, z, { parent: g, rx: Math.PI / 2, shadow: false })
}

function urnTopiary(k: Kit, g: Object3D, x: number) {
  k.cyl(0.17, 0.12, 0.3, '#d8d0c2', x, 0.15, 0, { parent: g }, 14)
  k.cyl(0.19, 0.19, 0.04, '#cfc6b6', x, 0.31, 0, { parent: g, shadow: false }, 14)
  k.ball(0.22, C.leaf, x, 0.52, 0, { parent: g }, 12)
  k.ball(0.12, C.leafLight, x + 0.08, 0.62, 0.08, { parent: g, shadow: false }, 8)
}

function cactus(k: Kit, g: Object3D, x: number, z: number, h: number) {
  k.cyl(0.1, 0.08, 0.14, C.terracotta, x, 0.07, z, { parent: g }, 12)
  k.cyl(0.05, 0.055, h, '#5f9a5a', x, 0.14 + h / 2, z, { parent: g }, 10)
  k.ball(0.05, '#5f9a5a', x, 0.14 + h, z, { parent: g, shadow: false }, 8)
  k.cyl(0.03, 0.03, h * 0.35, '#5f9a5a', x + 0.07, 0.14 + h * 0.6, z, { parent: g, shadow: false }, 8)
  k.ball(0.03, '#f28cb3', x, 0.14 + h + 0.05, z, { parent: g, shadow: false }, 6)
}

function trophy(k: Kit, g: Object3D, x: number, y: number, z: number) {
  k.cyl(0.05, 0.06, 0.04, C.darkWood, x, y + 0.02, z, { parent: g, shadow: false }, 10)
  k.cyl(0.012, 0.02, 0.08, '#d4af37', x, y + 0.08, z, { parent: g, mat: 'glossy', shadow: false }, 8)
  k.cyl(0.07, 0.035, 0.1, '#d4af37', x, y + 0.17, z, { parent: g, mat: 'glossy', shadow: false }, 12)
}

function coins(k: Kit, g: Object3D, x: number, y: number, z: number, n: number) {
  for (let i = 0; i < n; i++) k.cyl(0.04, 0.04, 0.012, '#e3b23c', x + (i % 2) * 0.004, y + 0.006 + i * 0.013, z, { parent: g, mat: 'glossy', shadow: false }, 12)
}

function flowersPot(k: Kit, g: Object3D, x: number, color: string) {
  k.cyl(0.16, 0.12, 0.24, C.potWhite, x, 0.12, 0, { parent: g, mat: 'glossy' }, 14)
  k.ball(0.17, C.leaf, x, 0.33, 0, { parent: g, s: [1, 0.7, 1] }, 10)
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2
    k.ball(0.045, i % 3 ? color : '#ffffff', x + Math.cos(a) * 0.1, 0.42 + (i % 2) * 0.03, Math.sin(a) * 0.1, { parent: g, shadow: false }, 6)
  }
}

function hangArt(k: Kit, picture: Rect, w: number, h: number, x: number, y: number, frameColor: string) {
  const z = -HALF_DEPTH + FACE
  k.box(w + 0.08, h + 0.08, 0.03, frameColor, x, y, z + 0.015, quiet)
  k.print(w, h, picture, x, y, z + 0.032, { mat: 'decor' })
}

// ---------- the eight styles ----------

type Furnish = (k: Kit, c: { s: Slots; room: RoomLayout; theme: Theme; color: string }) => void

const LAW_BOOKS = ['#6b2430', '#1f2f4a', '#2f4a3a', '#5b3424', '#7a2630']

const FURNISH: Record<ThemeId, Furnish> = {
  // Dirección: walnut bookcase, a globe, a credenza with trophies, a landscape in a gold frame.
  dir(k, { s, room }) {
    const bl = slot(k, s.backLeft)
    if (bl) {
      bookcase(k, bl.g, 1.4, 1.95, 0.4, '#5a3b28', BOOK_COLORS, room.index)
      trophy(k, bl.g, -0.35, 1.97, 0)
      trophy(k, bl.g, 0.3, 1.97, 0.02)
    }
    const br = slot(k, s.backRight)
    if (br) {
      const globe = k.at(-0.3, 0, 0, 0, br.g)
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2
        k.cyl(0.015, 0.02, 0.7, C.walnut, Math.cos(a) * 0.14, 0.35, Math.sin(a) * 0.14, { parent: globe, rz: Math.cos(a) * 0.15, rx: -Math.sin(a) * 0.15 }, 5)
      }
      k.add(new TorusGeometry(0.24, 0.012, 6, 24), '#c9a24a', 0, 0.92, 0, { parent: globe, mat: 'glossy', rz: 0.4 })
      k.ball(0.22, '#5d9cc6', 0, 0.92, 0, { parent: globe, mat: 'glossy' }, 18)
      k.ball(0.1, '#7fb06a', 0.1, 0.98, 0.14, { parent: globe, s: [1, 0.6, 0.5], shadow: false }, 8)
      k.ball(0.08, '#7fb06a', -0.12, 0.84, 0.15, { parent: globe, s: [1, 0.7, 0.5], shadow: false }, 8)
      urnTopiary(k, br.g, 0.42)
    }
    const bc = slot(k, s.backCenter)
    if (bc) {
      cabinet(k, bc.g, 2.2, 0.66, 0.36, '#5a3b28', '#d4af37')
      trophy(k, bc.g, -0.7, 0.68, 0)
      k.cyl(0.05, 0.06, 0.18, '#b98a5a', 0.2, 0.77, 0, { parent: bc.g, mat: 'glossy', shadow: false }, 12)
      k.ball(0.03, '#b98a5a', 0.2, 0.88, 0, { parent: bc.g, mat: 'glossy', shadow: false }, 8)
      k.box(0.22, 0.17, 0.02, '#d4af37', 0.65, 0.77, -0.05, { parent: bc.g, rx: -0.15, shadow: false })
      k.box(0.18, 0.13, 0.005, '#9fc6e0', 0.65, 0.77, -0.035, { parent: bc.g, rx: -0.15, shadow: false })
    }
    for (const r of [s.frontLeft, s.frontRight]) {
      const f = slot(k, r)
      if (f) urnTopiary(k, f.g, 0)
    }
    if (room.row === 'back') hangArt(k, DECOR.painting, 1.1, 0.82, (room.bounds.x0 + room.bounds.x1) / 2 + 2.25, 1.72, '#c9a24a')
  },

  // Programación: whiteboard, cube shelf with a console and figurines, coffee machine and a duck.
  dev(k, { s, room, theme, color }) {
    const bl = slot(k, s.backLeft)
    if (bl) standBoard(k, bl.g, 1.3, 0.8, 1.2, DECOR.whiteboard, '#b8bec6')
    const br = slot(k, s.backRight)
    if (br) {
      const w = 1.2
      const h = 1.15
      k.box(w, h, 0.36, '#f2efe9', 0, h / 2, 0, { parent: br.g })
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) k.box(w / 3 - 0.05, h / 2 - 0.06, 0.02, '#d9d4cb', -w / 3 + i * (w / 3), h / 4 + j * (h / 2), 0.17, { parent: br.g, shadow: false })
      // Retro console, a few books, figurines, a cactus on top.
      k.box(0.26, 0.08, 0.2, '#d8d4ce', -0.4, 0.66, 0.06, { parent: br.g, shadow: false })
      k.box(0.06, 0.03, 0.04, '#c53030', -0.45, 0.715, 0.12, { parent: br.g, shadow: false })
      for (let i = 0; i < 4; i++) k.box(0.05, 0.24, 0.2, BOOK_COLORS[(i + 2) % BOOK_COLORS.length], 0.02 + i * 0.06, 0.18, 0.04, { parent: br.g, shadow: false })
      k.ball(0.06, '#ffd166', 0.4, 0.7, 0.1, { parent: br.g, shadow: false }, 10)
      k.ball(0.07, color, 0.4, 0.13, 0.08, { parent: br.g, mat: 'glossy', shadow: false }, 10)
      k.add(new ConeGeometry(0.06, 0.14, 8), '#5cc8ff', -0.4, 0.17, 0.08, { parent: br.g, shadow: false })
      cactus(k, br.g, 0.35, 0, 0.28)
      cactus(k, br.g, -0.2, 0.05, 0.18)
    }
    const bc = slot(k, s.backCenter)
    if (bc) {
      cabinet(k, bc.g, 2.0, 0.62, 0.34, '#f2efe9', '#3a3f47', 4)
      k.box(0.26, 0.34, 0.24, '#2b2f36', -0.6, 0.81, 0, { parent: bc.g, mat: 'glossy' })
      k.box(0.2, 0.06, 0.02, '#c53030', -0.6, 0.9, 0.125, { parent: bc.g, shadow: false })
      mug(k, bc.g, -0.6, 0.64, 0.07, C.white)
      k.box(0.36, 0.05, 0.36, '#e2b878', 0.15, 0.66, 0, { parent: bc.g, ry: 0.2, shadow: false })
      k.box(0.3, 0.012, 0.03, '#c53030', 0.15, 0.69, 0.1, { parent: bc.g, ry: 0.2, shadow: false })
      const duck = k.at(0.7, 0, -0.4, 0.64, bc.g)
      k.ball(0.07, '#ffd23f', 0, 0.06, 0, { parent: duck, s: [1.2, 0.85, 1], shadow: false }, 10)
      k.ball(0.045, '#ffd23f', 0.05, 0.13, 0, { parent: duck, shadow: false }, 8)
      k.add(new ConeGeometry(0.02, 0.04, 6), '#f28c28', 0.1, 0.13, 0, { parent: duck, rz: -Math.PI / 2, shadow: false })
    }
    const fl = slot(k, s.frontLeft)
    if (fl) {
      k.ball(0.36, theme.chair ?? color, 0, 0.16, 0, { parent: fl.g, s: [1, 0.45, 1] }, 12)
      k.ball(0.26, theme.chair ?? color, 0, 0.3, -0.18, { parent: fl.g, s: [1.2, 0.9, 0.6] }, 10)
    }
    const fr = slot(k, s.frontRight)
    if (fr) {
      cactus(k, fr.g, -0.2, 0, 0.3)
      cactus(k, fr.g, 0.12, 0.05, 0.2)
      smallPlant(k, 0.45, 0, -0.05, 0.8, 'succulent', fr.g)
    }
    if (room.row === 'back') hangArt(k, DECOR.kanban, 1.05, 0.7, (room.bounds.x0 + room.bounds.x1) / 2 + 2.25, 1.75, '#9aa3ad')
  },

  // Sistemas: server racks with blinking lights, a monitoring screen, a toolbox and a traffic cone.
  sis(k, { s }) {
    const bl = slot(k, s.backLeft)
    if (bl) {
      for (const x of [-0.37, 0.37]) {
        k.box(0.7, 1.9, 0.46, '#2a2f36', x, 0.95, 0, { parent: bl.g, mat: 'glossy' })
        k.print(0.56, 1.6, DECOR.rackLeds, x, 0.98, 0.232, { parent: bl.g, mat: 'decorGlow' })
        k.box(0.7, 0.04, 0.46, '#3a414a', x, 1.92, 0, { parent: bl.g, shadow: false })
      }
    }
    const br = slot(k, s.backRight)
    if (br) {
      k.box(0.08, 1.2, 0.08, C.charcoal, 0, 0.6, -0.12, { parent: br.g })
      k.box(0.6, 0.04, 0.4, C.charcoal, 0, 0.02, -0.08, { parent: br.g, shadow: false })
      k.box(1.3, 0.8, 0.06, '#1b2027', 0, 1.5, -0.08, { parent: br.g, mat: 'glossy' })
      k.print(1.2, 0.7, DECOR.dashboard, 0, 1.5, -0.048, { parent: br.g, mat: 'decorGlow' })
      k.box(0.45, 0.38, 0.32, '#3a414a', 0.45, 0.19, 0.02, { parent: br.g })
      k.box(0.06, 0.03, 0.01, '#38e08a', 0.32, 0.3, 0.18, { parent: br.g, mat: 'decorGlow', shadow: false })
    }
    const bc = slot(k, s.backCenter)
    if (bc) {
      cabinet(k, bc.g, 2.0, 0.6, 0.34, '#5d6b78', '#f2c230', 4)
      k.box(0.8, 0.12, 0.3, '#2a2f36', -0.4, 0.67, 0, { parent: bc.g, mat: 'glossy' })
      k.print(0.7, 0.06, DECOR.rackLeds, -0.4, 0.67, 0.152, { parent: bc.g, mat: 'decorGlow' })
      k.add(new TorusGeometry(0.12, 0.05, 8, 16), '#f28c28', 0.5, 0.78, 0, { parent: bc.g })
      k.cyl(0.05, 0.05, 0.1, '#3a3f47', 0.5, 0.78, 0, { parent: bc.g, rx: Math.PI / 2, shadow: false }, 10)
    }
    const fl = slot(k, s.frontLeft)
    if (fl) {
      k.box(0.6, 0.5, 0.38, '#c53030', 0, 0.3, 0, { parent: fl.g, mat: 'glossy' })
      for (let i = 0; i < 3; i++) k.box(0.56, 0.01, 0.01, '#7a1f1f', 0, 0.12 + i * 0.13, 0.195, { parent: fl.g, shadow: false })
      for (const x of [-0.24, 0.24]) k.cyl(0.04, 0.04, 0.03, C.charcoal, x, 0.04, 0.12, { parent: fl.g, rz: Math.PI / 2, shadow: false }, 10)
      k.box(0.3, 0.05, 0.05, C.metal, 0, 0.58, 0, { parent: fl.g, mat: 'glossy', shadow: false })
    }
    const fr = slot(k, s.frontRight)
    if (fr) {
      k.cyl(0.08, 0.08, 0.45, '#d12f2f', -0.3, 0.225, 0, { parent: fr.g, mat: 'glossy' }, 12)
      k.cyl(0.03, 0.03, 0.06, C.charcoal, -0.3, 0.48, 0, { parent: fr.g, shadow: false }, 8)
      k.box(0.34, 0.03, 0.34, '#f28c28', 0.25, 0.015, 0, { parent: fr.g })
      k.cyl(0.02, 0.13, 0.5, '#f28c28', 0.25, 0.27, 0, { parent: fr.g }, 12)
      k.cyl(0.075, 0.1, 0.08, '#ffffff', 0.25, 0.25, 0, { parent: fr.g, shadow: false }, 12)
    }
  },

  // Finanzas: filing cabinets, a safe, an abacus, a piggy bank and a chart going up.
  fin(k, { s, room }) {
    const bl = slot(k, s.backLeft)
    if (bl) {
      for (const x of [-0.33, 0.33]) {
        k.box(0.6, 1.3, 0.46, '#a3ae9f', x, 0.65, 0, { parent: bl.g, mat: 'glossy' })
        for (let i = 0; i < 4; i++) {
          k.box(0.54, 0.28, 0.01, '#b5bfb1', x, 0.18 + i * 0.31, 0.235, { parent: bl.g, shadow: false })
          k.box(0.14, 0.025, 0.025, C.metal, x, 0.26 + i * 0.31, 0.25, { parent: bl.g, mat: 'glossy', shadow: false })
        }
      }
      smallPlant(k, -0.3, 1.3, 0, 0.6, 'succulent', bl.g)
      k.box(0.3, 0.06, 0.22, '#f3ead9', 0.3, 1.33, 0, { parent: bl.g, shadow: false })
      k.box(0.28, 0.05, 0.2, '#e8dcc6', 0.32, 1.38, 0, { parent: bl.g, ry: 0.15, shadow: false })
    }
    const br = slot(k, s.backRight)
    if (br) {
      k.soft(0.72, 0.85, 0.5, 0.04, '#2f4f3f', -0.25, 0.425, 0, { parent: br.g, mat: 'glossy' })
      k.cyl(0.09, 0.09, 0.03, '#d4af37', -0.25, 0.5, 0.26, { parent: br.g, rx: Math.PI / 2, mat: 'glossy', shadow: false }, 16)
      k.box(0.03, 0.18, 0.03, '#d4af37', -0.05, 0.42, 0.26, { parent: br.g, mat: 'glossy', shadow: false })
      coins(k, br.g, -0.4, 0.85, 0, 5)
      coins(k, br.g, -0.28, 0.85, 0.05, 3)
      tallPlant(k, 0.45, 0, 0.55, br.g)
    }
    const bc = slot(k, s.backCenter)
    if (bc) {
      cabinet(k, bc.g, 2.1, 0.64, 0.36, '#c08a5a', '#3f6e4e')
      // Abacus
      const ab = k.at(-0.55, 0, 0, 0.66, bc.g)
      for (const x of [-0.2, 0.2]) k.box(0.03, 0.3, 0.06, C.darkWood, x, 0.15, 0, { parent: ab, shadow: false })
      for (let r = 0; r < 4; r++) {
        k.cyl(0.006, 0.006, 0.4, C.metal, 0, 0.06 + r * 0.065, 0, { parent: ab, rz: Math.PI / 2, shadow: false }, 4)
        for (let b = 0; b < 5; b++) k.ball(0.022, ['#c53030', '#d9a400', '#3f6e4e', '#2b6cb0'][r], -0.14 + b * 0.04 + (b > 2 ? 0.08 : 0), 0.06 + r * 0.065, 0, { parent: ab, shadow: false }, 6)
      }
      // Piggy bank
      const pig = k.at(0.25, 0, -0.3, 0.66, bc.g)
      k.ball(0.11, '#f2a7b8', 0, 0.12, 0, { parent: pig, mat: 'glossy', s: [1.25, 1, 1] }, 14)
      k.cyl(0.04, 0.045, 0.04, '#f2a7b8', 0.14, 0.12, 0, { parent: pig, rz: Math.PI / 2, mat: 'glossy', shadow: false }, 10)
      for (const [x, z] of [[-0.07, -0.05], [0.07, -0.05], [-0.07, 0.05], [0.07, 0.05]]) k.cyl(0.02, 0.02, 0.05, '#f2a7b8', x, 0.025, z, { parent: pig, shadow: false }, 6)
      for (const z of [-0.05, 0.05]) k.add(new ConeGeometry(0.025, 0.05, 5), '#f2a7b8', 0.08, 0.22, z, { parent: pig, shadow: false })
      coins(k, bc.g, 0.7, 0.66, 0, 6)
      coins(k, bc.g, 0.82, 0.66, 0.04, 4)
    }
    const fl = slot(k, s.frontLeft)
    if (fl) smallPlant(k, 0, 0, 0, 1.1, 'succulent', fl.g)
    const fr = slot(k, s.frontRight)
    if (fr) {
      smallPlant(k, 0, 0, 0, 1.1, 'bush', fr.g)
    }
    if (room.row === 'back') hangArt(k, DECOR.chart, 0.85, 0.85, (room.bounds.x0 + room.bounds.x1) / 2 + 2.25, 1.85, '#3f6e4e')
  },

  // Marketing: a cork mood board, an easel with a painting, paint pots, poufs.
  mkt(k, { s, theme, color }) {
    const bl = slot(k, s.backLeft)
    if (bl) standBoard(k, bl.g, 1.35, 1.0, 1.3, DECOR.moodboard, '#8a5a3c')
    const br = slot(k, s.backRight)
    if (br) {
      const easel = k.at(-0.2, 0, 0.15, 0, br.g)
      for (const x of [-0.25, 0.25]) k.box(0.04, 1.7, 0.04, C.oak, x, 0.85, 0, { parent: easel, rz: x > 0 ? -0.08 : 0.08 })
      k.box(0.04, 1.6, 0.04, C.oak, 0, 0.8, -0.3, { parent: easel, rx: 0.2 })
      k.box(0.6, 0.04, 0.08, C.oak, 0, 0.72, 0.03, { parent: easel })
      k.box(0.62, 0.78, 0.03, '#efe6d6', 0, 1.13, 0.02, { parent: easel, rx: -0.06 })
      k.print(0.58, 0.74, DECOR.canvasArt, 0, 1.13, 0.037, { parent: easel, mat: 'decor', rx: -0.06 })
      for (const [i, c] of ['#ff8a5c', '#3fb6a8', '#f6c344'].entries()) {
        k.cyl(0.08, 0.08, 0.12, c, 0.35 + (i % 2) * 0.12, 0.06, -0.05 + i * 0.1, { parent: br.g, mat: 'glossy' }, 12)
      }
    }
    const bc = slot(k, s.backCenter)
    if (bc) {
      cabinet(k, bc.g, 2.0, 0.6, 0.34, '#f6f2ec', theme.rail, 4)
      const vases: [number, number, number, string][] = [[-0.7, 0.09, 0.26, '#3fb6a8'], [-0.45, 0.07, 0.18, '#f6c344'], [0.1, 0.1, 0.3, color], [0.6, 0.06, 0.2, '#7c5cd6']]
      for (const [x, r, h, c] of vases) {
        k.cyl(r * 0.7, r, h, c, x, 0.62 + h / 2, 0, { parent: bc.g, mat: 'glossy' }, 12)
        k.ball(r * 0.9, '#ffffff', x, 0.62 + h + r * 0.5, 0, { parent: bc.g, shadow: false }, 8)
      }
    }
    const fl = slot(k, s.frontLeft)
    if (fl) {
      pouf(k, fl.g, -0.3, 0, '#f6c344')
      pouf(k, fl.g, 0.25, 0.02, '#3fb6a8', 0.2)
    }
    const fr = slot(k, s.frontRight)
    if (fr) flowersPot(k, fr.g, 0, '#f28cb3')
  },

  // Legal: law books floor to ceiling, scales of justice, a gavel and boxes of files.
  leg(k, { s, room }) {
    const bl = slot(k, s.backLeft)
    if (bl) bookcase(k, bl.g, 1.45, 2.05, 0.42, '#4a2c22', LAW_BOOKS, room.index * 3)
    const br = slot(k, s.backRight)
    if (br) {
      k.cyl(0.18, 0.2, 1.0, '#ece6dc', -0.1, 0.5, 0, { parent: br.g, mat: 'glossy' }, 16)
      k.box(0.46, 0.05, 0.46, '#ece6dc', -0.1, 1.02, 0, { parent: br.g, mat: 'glossy', shadow: false })
      const scales = k.at(-0.1, 0, 0, 1.05, br.g)
      k.cyl(0.07, 0.08, 0.03, '#b08d57', 0, 0.015, 0, { parent: scales, mat: 'glossy', shadow: false }, 12)
      k.cyl(0.012, 0.012, 0.4, '#b08d57', 0, 0.22, 0, { parent: scales, mat: 'glossy', shadow: false }, 6)
      k.box(0.42, 0.015, 0.015, '#b08d57', 0, 0.4, 0, { parent: scales, mat: 'glossy', shadow: false })
      for (const x of [-0.2, 0.2]) {
        k.cyl(0.004, 0.004, 0.16, '#b08d57', x, 0.32, 0, { parent: scales, shadow: false }, 3)
        k.cyl(0.08, 0.05, 0.025, '#b08d57', x, 0.24, 0, { parent: scales, mat: 'glossy', shadow: false }, 12)
      }
      smallPlant(k, 0.5, 0, 0, 0.9, 'bush', br.g)
    }
    const bc = slot(k, s.backCenter)
    if (bc) {
      cabinet(k, bc.g, 2.1, 0.66, 0.36, '#4a2c22', '#b08d57')
      for (let i = 0; i < 3; i++) k.box(0.3, 0.05, 0.22, i % 2 ? '#f3ead9' : '#e8dcc6', -0.6, 0.69 + i * 0.05, 0, { parent: bc.g, ry: i * 0.1, shadow: false })
      k.cyl(0.08, 0.09, 0.03, C.darkWood, 0.3, 0.68, 0, { parent: bc.g, shadow: false }, 14)
      const gavel = k.at(0.3, 0, 0.5, 0.72, bc.g)
      k.cyl(0.035, 0.035, 0.12, '#5b3424', 0, 0.035, 0, { parent: gavel, rz: Math.PI / 2, shadow: false }, 10)
      k.cyl(0.01, 0.012, 0.22, '#5b3424', 0, 0.035, 0.1, { parent: gavel, rx: Math.PI / 2, shadow: false }, 6)
    }
    const fl = slot(k, s.frontLeft)
    if (fl) {
      k.cyl(0.18, 0.13, 0.26, C.pot, 0, 0.13, 0, { parent: fl.g }, 14)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const leaf = k.at(Math.cos(a) * 0.05, Math.sin(a) * 0.05, -a, 0.26, fl.g)
        k.ball(0.2, i % 2 ? C.leaf : C.leafLight, 0.14, 0.06, 0, { parent: leaf, s: [1, 0.22, 0.4], rz: -0.4, shadow: false }, 8)
      }
    }
    const fr = slot(k, s.frontRight)
    if (fr) {
      for (let i = 0; i < 3; i++) {
        const y = i * 0.26
        k.box(0.42, 0.25, 0.32, '#c9a26b', (i % 2) * 0.05 - 0.1, y + 0.125, 0, { parent: fr.g, ry: i * 0.08 })
        k.box(0.16, 0.07, 0.005, '#f7f5f0', (i % 2) * 0.05 - 0.1, y + 0.13, 0.163, { parent: fr.g, ry: i * 0.08, shadow: false })
      }
      k.box(0.42, 0.25, 0.32, '#c9a26b', 0.35, 0.125, 0, { parent: fr.g, ry: -0.1 })
    }
    if (room.row === 'back') hangArt(k, DECOR.diploma, 0.5, 0.62, (room.bounds.x0 + room.bounds.x1) / 2 + 2.25, 1.85, '#2b1d16')
  },

  // Ventas y clientes: a shop counter under a striped awning, a product shelf, parcels, a chalk sign.
  ven(k, { s, color }) {
    const bl = slot(k, s.backLeft)
    if (bl) {
      k.box(1.4, 0.95, 0.42, '#f6efe2', 0, 0.475, 0, { parent: bl.g })
      k.box(1.46, 0.05, 0.48, C.oak, 0, 0.975, 0.01, { parent: bl.g })
      for (let i = 0; i < 5; i++) k.box(0.26, 0.85, 0.01, i % 2 ? color : '#f6efe2', -0.56 + i * 0.28, 0.45, 0.215, { parent: bl.g, shadow: false })
      k.box(0.3, 0.18, 0.24, '#3a3f47', -0.35, 1.09, -0.02, { parent: bl.g, mat: 'glossy' })
      k.box(0.24, 0.1, 0.02, '#9fd3ec', -0.35, 1.15, 0.1, { parent: bl.g, shadow: false })
      k.add(new ConeGeometry(0.06, 0.06, 12), '#d4af37', 0.4, 1.03, 0.05, { parent: bl.g, mat: 'glossy', shadow: false })
      k.ball(0.015, '#d4af37', 0.4, 1.07, 0.05, { parent: bl.g, mat: 'glossy', shadow: false }, 6)
      // Striped awning on two posts.
      for (const x of [-0.7, 0.7]) k.box(0.04, 2.1, 0.04, C.oak, x, 1.05, -0.18, { parent: bl.g, shadow: false })
      for (let i = 0; i < 7; i++) k.box(0.2, 0.02, 0.6, i % 2 ? '#f6efe2' : color, -0.6 + i * 0.2, 2.02, 0.06, { parent: bl.g, rx: 0.35 })
      for (let i = 0; i < 7; i++) k.ball(0.1, i % 2 ? '#f6efe2' : color, -0.6 + i * 0.2, 1.92, 0.33, { parent: bl.g, s: [1, 0.5, 0.4], shadow: false }, 8)
      k.print(0.5, 0.25, DECOR.openSign, 0, 1.6, 0.3, { parent: bl.g, mat: 'decor' })
    }
    const br = slot(k, s.backRight)
    if (br) {
      const w = 1.3
      k.box(w, 1.55, 0.04, C.oak, 0, 0.775, -0.17, { parent: br.g })
      for (const x of [-w / 2, w / 2]) k.box(0.04, 1.55, 0.36, C.oak, x, 0.775, 0, { parent: br.g })
      for (let i = 0; i < 4; i++) {
        const y = 0.05 + i * 0.48
        k.box(w, 0.03, 0.36, C.oak, 0, y, 0, { parent: br.g, shadow: false })
        if (i === 3) continue
        for (let j = 0; j < 4; j++) {
          const c = ['#f4a259', '#3fb6a8', '#f6c344', '#e85d8a', '#5cc8ff'][(i + j * 2) % 5]
          const bw = 0.2 + ((i + j) % 2) * 0.06
          k.box(bw, 0.2 + (j % 2) * 0.08, 0.22, c, -0.45 + j * 0.3, y + 0.12 + (j % 2) * 0.04, 0.02, { parent: br.g, shadow: false })
        }
      }
      for (const [i, c] of [color, '#5cc8ff', '#f6c344'].entries()) {
        const x = -0.35 + i * 0.32
        k.cyl(0.003, 0.003, 0.7, '#f7f5f0', x, 1.9, 0, { parent: br.g, shadow: false }, 3)
        k.ball(0.15, c, x, 2.34 + (i % 2) * 0.12, 0, { parent: br.g, mat: 'glossy', s: [1, 1.18, 1], shadow: false }, 12)
      }
    }
    const bc = slot(k, s.backCenter)
    if (bc) {
      for (let i = 0; i < 4; i++) {
        const x = -0.8 + i * 0.36
        const h = 0.28 + (i % 2) * 0.1
        k.box(0.32, h, 0.3, '#c9a26b', x, h / 2, 0, { parent: bc.g, ry: (i % 3) * 0.08 })
        k.box(0.06, 0.005, 0.3, '#e3c48f', x, h + 0.003, 0, { parent: bc.g, ry: (i % 3) * 0.08, shadow: false })
      }
      k.box(0.3, 0.24, 0.28, '#c9a26b', -0.62, 0.47, 0, { parent: bc.g, ry: 0.2 })
      // Little red post box.
      k.soft(0.34, 0.6, 0.3, 0.06, '#d12f2f', 0.75, 0.3, 0, { parent: bc.g, mat: 'glossy' })
      k.box(0.2, 0.025, 0.02, '#3a3f47', 0.75, 0.48, 0.152, { parent: bc.g, shadow: false })
    }
    const fl = slot(k, s.frontLeft)
    if (fl) {
      const a = k.at(0, 0, 0.2, 0, fl.g)
      k.box(0.5, 0.68, 0.04, '#8a5a3c', 0, 0.36, 0.1, { parent: a, rx: -0.2 })
      k.print(0.42, 0.56, DECOR.chalkSign, 0, 0.37, 0.127, { parent: a, mat: 'decor', rx: -0.2 })
      k.box(0.5, 0.68, 0.04, '#8a5a3c', 0, 0.36, -0.1, { parent: a, rx: 0.2 })
    }
    const fr = slot(k, s.frontRight)
    if (fr) {
      k.box(0.6, 0.3, 0.4, '#b98a5a', 0, 0.15, 0, { parent: fr.g })
      for (let i = 0; i < 3; i++) k.box(0.62, 0.02, 0.42, '#8a5a3c', 0, 0.06 + i * 0.1, 0, { parent: fr.g, shadow: false })
      for (let i = 0; i < 12; i++) k.ball(0.07, i % 4 ? C.orange : '#f6c344', -0.22 + (i % 4) * 0.14, 0.33 + (i % 3) * 0.02, -0.12 + Math.floor(i / 4) * 0.12, { parent: fr.g, shadow: false }, 8)
    }
  },

  // Recursos humanos: a board of team photos, a tea trolley, a yoga ball, plants and poufs.
  rrhh(k, { s, theme }) {
    const bl = slot(k, s.backLeft)
    if (bl) {
      standBoard(k, bl.g, 1.25, 0.94, 1.35, DECOR.photoBoard, '#9c86c9')
      const cart = k.at(0, 0.08, 0, 0, bl.g)
      for (const y of [0.18, 0.55]) k.box(0.7, 0.03, 0.32, C.oak, 0, y, 0, { parent: cart, shadow: false })
      for (const x of [-0.33, 0.33]) k.box(0.025, 0.58, 0.025, C.charcoal, x, 0.3, 0.14, { parent: cart, shadow: false })
      const pot = k.at(-0.12, 0.02, 0, 0.57, cart)
      k.ball(0.09, '#f3ead9', 0, 0.08, 0, { parent: pot, mat: 'glossy', s: [1.1, 0.9, 1.1] }, 12)
      k.cyl(0.012, 0.02, 0.1, '#f3ead9', 0.1, 0.1, 0, { parent: pot, rz: -0.9, mat: 'glossy', shadow: false }, 6)
      mug(k, cart, 0.12, 0.57, 0.04, '#f7c6d9')
      mug(k, cart, 0.24, 0.57, -0.04, '#a7c4e0', 1)
    }
    const br = slot(k, s.backRight)
    if (br) {
      k.ball(0.32, theme.chair ?? '#b7a3db', -0.3, 0.32, 0.02, { parent: br.g, mat: 'glossy' }, 18)
      tallPlant(k, 0.4, 0, 0.6, br.g)
    }
    const bc = slot(k, s.backCenter)
    if (bc) {
      cabinet(k, bc.g, 2.0, 0.6, 0.34, '#efe6f3', '#9c86c9', 4)
      for (const x of [-0.7, 0.75]) {
        smallPlant(k, x, 0.62, 0, 0.6, 'bush', bc.g)
      }
      for (const [i, x] of [-0.2, -0.05, 0.1].entries()) {
        k.cyl(0.035, 0.035, 0.1 + i * 0.04, '#fbf3e4', x, 0.67 + i * 0.02, 0, { parent: bc.g, shadow: false }, 10)
      }
      k.box(0.24, 0.06, 0.18, '#9c86c9', 0.4, 0.65, 0, { parent: bc.g, shadow: false })
      k.box(0.22, 0.05, 0.17, '#f7c6d9', 0.41, 0.7, 0, { parent: bc.g, ry: 0.1, shadow: false })
    }
    const fl = slot(k, s.frontLeft)
    if (fl) {
      pouf(k, fl.g, -0.3, 0, '#cbbcf0')
      pouf(k, fl.g, 0.25, 0.02, '#f7c6d9', 0.2)
    }
    const fr = slot(k, s.frontRight)
    if (fr) flowersPot(k, fr.g, 0, '#e85d8a')
  },
}

/** The department's furniture in its reserved corners. */
export function furnishRoom(k: Kit, room: RoomLayout, theme: Theme, color: string) {
  FURNISH[theme.id](k, { s: room.decor, room, theme, color })
}

/** What a desk of this department carries besides the laptop and the lamp. */
export function deskExtras(k: Kit, d: Object3D, top: number, theme: Theme, seed: number, color: string) {
  switch (theme.id) {
    case 'dir':
      k.box(0.5, 0.008, 0.34, '#2f5a46', 0, top + 0.004, -0.04, { parent: d, shadow: false })
      k.box(0.2, 0.05, 0.04, '#d4af37', -0.36, top + 0.025, 0.2, { parent: d, mat: 'glossy', rx: -0.3, shadow: false })
      return
    case 'dev':
    case 'sis': {
      const m = k.at(-0.32, 0.17, 0.25, top, d)
      k.box(0.12, 0.012, 0.1, C.charcoal, 0, 0.006, 0, { parent: m, shadow: false })
      k.box(0.03, 0.22, 0.03, C.charcoal, 0, 0.11, 0, { parent: m, shadow: false })
      k.box(0.42, 0.26, 0.03, '#3a414a', 0, 0.28, 0.01, { parent: m, mat: 'glossy' })
      k.ball(0.022, theme.id === 'dev' ? color : '#38e08a', 0, 0.3, 0.028, { parent: m, mat: 'glossy', shadow: false }, 6)
      if (theme.id === 'dev' && seed % 2) k.ball(0.025, '#ffd23f', -0.12, 0.36, 0.03, { parent: m, shadow: false }, 6)
      return
    }
    case 'fin':
      k.box(0.12, 0.02, 0.16, '#e8dcc6', -0.36, top + 0.01, 0.14, { parent: d, ry: 0.2, shadow: false })
      k.box(0.1, 0.004, 0.06, '#3a3f47', -0.36, top + 0.022, 0.11, { parent: d, ry: 0.2, shadow: false })
      for (let i = 0; i < 4; i++) k.box(0.2, 0.01, 0.28, '#f7f5f0', 0.3 - 0.01 * i, top + 0.005 + i * 0.01, -0.12, { parent: d, ry: i * 0.05, shadow: false })
      return
    case 'mkt': {
      k.cyl(0.04, 0.035, 0.09, theme.rail, -0.38, top + 0.045, 0.18, { parent: d, mat: 'glossy', shadow: false }, 10)
      for (const [i, c] of ['#ff8a5c', '#3fb6a8', '#7c5cd6'].entries()) k.cyl(0.006, 0.006, 0.14, c, -0.39 + i * 0.012, top + 0.12, 0.18, { parent: d, rz: (i - 1) * 0.15, shadow: false }, 4)
      k.box(0.24, 0.015, 0.18, '#f7c6d9', 0.3, top + 0.008, -0.12, { parent: d, ry: -0.2, shadow: false })
      return
    }
    case 'leg':
      for (let i = 0; i < 5; i++) k.box(0.22, 0.012, 0.3, i % 2 ? '#f7f5f0' : '#efe6d6', -0.33, top + 0.006 + i * 0.012, 0.12, { parent: d, ry: i * 0.04, shadow: false })
      return
    case 'ven': {
      k.box(0.16, 0.05, 0.14, '#3a3f47', 0.32, top + 0.025, -0.14, { parent: d, mat: 'glossy', shadow: false })
      k.cyl(0.018, 0.018, 0.16, '#3a3f47', 0.32, top + 0.07, -0.14, { parent: d, rz: Math.PI / 2, mat: 'glossy', shadow: false }, 6)
      return
    }
    case 'rrhh':
      smallPlant(k, -0.36, top + 0.025, 0.16, 0.42, seed % 2 ? 'succulent' : 'bush', d)
      return
  }
}

