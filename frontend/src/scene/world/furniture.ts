import { ConeGeometry, CylinderGeometry, type Object3D, Vector3 } from 'three'
import { CEILING } from '../../domain/building'
import { deskExtras } from './decorate'
import { BOOK_COLORS, C, type Kit, type LevelOut, mug, smallPlant } from './kit'
import type { Theme } from './themes'

// Furniture shared by the rooms and the shared areas: workstations, office chairs, sofas, lamps.
// Every piece is built facing +z (the camera) in its own frame.

const quiet = { shadow: false }

/** Ergonomic office chair: five-star base on casters, gas lift, contoured seat and back, armrests. */
export function officeChair(k: Kit, parent: Object3D, x: number, z: number, ry: number, seat: string, tall = false) {
  const ch = k.at(x, z, ry, 0, parent)
  const frame = C.charcoal
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3
    k.box(0.035, 0.03, 0.25, frame, Math.sin(a) * 0.12, 0.07, Math.cos(a) * 0.12, { parent: ch, ry: a, mat: 'glossy', ...quiet })
    k.ball(0.028, '#22252a', Math.sin(a) * 0.24, 0.03, Math.cos(a) * 0.24, { parent: ch, ...quiet }, 6)
  }
  k.cyl(0.03, 0.03, 0.24, '#8d9299', 0, 0.2, 0, { parent: ch, mat: 'glossy', ...quiet }, 8)
  k.cyl(0.045, 0.045, 0.07, frame, 0, 0.11, 0, { parent: ch, ...quiet }, 8)
  k.soft(0.46, 0.08, 0.44, 0.035, seat, 0, 0.36, 0.01, { parent: ch })
  // Back on a curved spine, with a lumbar cushion.
  const backH = tall ? 0.62 : 0.44
  k.box(0.05, 0.3, 0.03, frame, 0, 0.45, -0.21, { parent: ch, rx: 0.1, ...quiet })
  k.soft(0.44, backH, 0.07, 0.035, seat, 0, 0.6 + backH / 2 - 0.02, -0.24, { parent: ch, rx: 0.1 })
  k.soft(0.34, 0.12, 0.04, 0.02, seat, 0, 0.62, -0.19, { parent: ch, rx: 0.1, ...quiet })
  for (const s of [-1, 1]) {
    k.box(0.03, 0.2, 0.03, frame, s * 0.24, 0.48, -0.02, { parent: ch, ...quiet })
    k.soft(0.06, 0.035, 0.26, 0.015, '#3a3d44', s * 0.24, 0.59, 0.01, { parent: ch, ...quiet })
  }
}

/** One workstation: desk on sled legs with a drawer unit, laptop, lamp, chair; a cardboard box marks a desk waiting for its agent. */
export function workstation(k: Kit, out: LevelOut, x: number, z: number, color: string, seed: number, planned: boolean, theme: Theme) {
  const d = k.at(x, z)
  const top = 0.72
  k.soft(1.1, 0.045, 0.66, 0.018, theme.deskTop, 0, top, 0, { parent: d })
  // Sled legs: a closed loop of square tube at each end, a beam between them.
  for (const s of [-1, 1]) {
    const lx = s * 0.5
    for (const lz of [-0.26, 0.26]) k.box(0.035, top - 0.02, 0.035, theme.deskFrame, lx, (top - 0.02) / 2, lz, { parent: d, ...quiet })
    k.box(0.04, 0.03, 0.58, theme.deskFrame, lx, 0.015, 0, { parent: d, ...quiet })
    k.box(0.04, 0.03, 0.58, theme.deskFrame, lx, top - 0.035, 0, { parent: d, ...quiet })
  }
  k.box(0.96, 0.04, 0.03, theme.deskFrame, 0, top - 0.06, 0.05, { parent: d, ...quiet })
  k.box(0.98, 0.26, 0.02, theme.deskFrame, 0, top - 0.2, 0.28, { parent: d }) // modesty panel
  // Drawer unit under the right-hand side.
  const ped = k.at(0.3, 0.02, 0, 0, d)
  k.soft(0.36, 0.5, 0.5, 0.02, '#e9e5de', 0, 0.28, 0, { parent: ped })
  for (let i = 0; i < 3; i++) k.box(0.3, 0.004, 0.01, '#b8b2a8', 0, 0.16 + i * 0.15, -0.252, { parent: ped, ...quiet })
  k.box(0.1, 0.015, 0.02, C.metal, 0, 0.47, -0.255, { parent: ped, mat: 'glossy', ...quiet })
  // Wastepaper basket and a power strip under the desk.
  k.cyl(0.11, 0.09, 0.28, seed % 2 ? '#3a3d44' : '#d8d0c2', -0.32, 0.14, 0.06, { parent: d, ...quiet }, 10)
  k.box(0.3, 0.04, 0.06, '#f2efe8', -0.05, 0.02, 0.2, { parent: d, ...quiet })

  if (planned) {
    k.box(0.42, 0.3, 0.34, '#c9a26b', -0.1, top + 0.17, 0.02, { parent: d, ry: 0.2 })
    k.box(0.44, 0.02, 0.1, '#e3c48f', -0.1, top + 0.33, 0.02, { parent: d, ry: 0.2, ...quiet })
  } else {
    // Laptop, lid towards the agent so its back faces the camera and never hides the face.
    k.box(0.36, 0.02, 0.25, '#c6c9cf', 0, top + 0.035, -0.02, { parent: d, mat: 'glossy', ...quiet })
    k.box(0.36, 0.24, 0.015, '#c6c9cf', 0, top + 0.15, 0.11, { parent: d, mat: 'glossy', rx: -0.25 })
    k.ball(0.025, color, 0, top + 0.16, 0.125, { parent: d, mat: 'glossy', ...quiet }, 6)
    k.box(0.24, 0.006, 0.1, '#2f3238', 0.02, top + 0.026, -0.2, { parent: d, ...quiet }) // keyboard rest
    mug(k, d, -0.38, top + 0.025, -0.12, BOOK_COLORS[seed % BOOK_COLORS.length], seed)
    deskExtras(k, d, top, theme, seed, color)
    if (theme.id === 'ven' && seed % 3 === 0) smallPlant(k, -0.36, top + 0.025, 0.16, 0.42, seed % 2 ? 'succulent' : 'bush', d)
    else if (theme.id === 'ven' && seed % 3 === 1) {
      for (let i = 0; i < 3; i++) k.box(0.22, 0.04, 0.16, BOOK_COLORS[(seed + i * 3) % BOOK_COLORS.length], -0.34, top + 0.045 + i * 0.04, 0.14, { parent: d, ry: i * 0.2, ...quiet })
    }
  }
  // Desk lamp: glows at night.
  const lamp = k.at(0.42, 0.18, -0.6, top + 0.025, d)
  k.cyl(0.06, 0.07, 0.02, C.charcoal, 0, 0.01, 0, { parent: lamp, ...quiet }, 10)
  k.cyl(0.01, 0.01, 0.3, C.charcoal, 0, 0.16, 0, { parent: lamp, rz: 0.2, ...quiet }, 5)
  k.add(new ConeGeometry(0.08, 0.1, 12, 1, true), '#ffffff', -0.04, 0.32, 0, { parent: lamp, mat: 'shade', ...quiet })
  out.lampGlows.push(new Vector3(x + 0.38, top + 0.3, z + 0.18))

  officeChair(k, k.root, x, z - 0.55, 0, theme.chair ?? color, theme.id === 'dir' || theme.id === 'leg')
}

/** Upholstered sofa, `seats` places wide, facing +z. */
export function sofa(k: Kit, parent: Object3D, x: number, z: number, seats: number, color: string, cushion: string, ry = 0) {
  const g = k.at(x, z, ry, 0, parent)
  const w = seats * 1.0 + 0.2
  k.soft(w, 0.36, 0.95, 0.08, color, 0, 0.27, 0, { parent: g })
  k.soft(w, 0.6, 0.26, 0.1, color, 0, 0.62, -0.36, { parent: g })
  for (const side of [-1, 1]) k.soft(0.26, 0.5, 0.95, 0.1, color, side * (w / 2), 0.45, 0, { parent: g })
  for (let i = 0; i < seats; i++) k.soft(0.96, 0.12, 0.74, 0.06, cushion, (i - (seats - 1) / 2) * 1.0, 0.5, 0.06, { parent: g })
  for (const side of [-1, 1]) k.cyl(0.03, 0.02, 0.1, C.darkWood, side * (w / 2 - 0.1), 0.05, 0.36, { parent: g, ...quiet }, 6)
  return g
}

export function armchair(k: Kit, parent: Object3D, x: number, z: number, ry: number, color: string) {
  const g = k.at(x, z, ry, 0, parent)
  k.soft(0.86, 0.34, 0.78, 0.08, color, 0, 0.27, 0, { parent: g })
  k.soft(0.86, 0.56, 0.22, 0.09, color, 0, 0.62, -0.33, { parent: g, rx: -0.12 })
  for (const s of [-1, 1]) k.soft(0.16, 0.4, 0.74, 0.07, color, s * 0.43, 0.46, 0, { parent: g })
  for (const [lx, lz] of [[-0.34, 0.3], [0.34, 0.3], [-0.34, -0.3], [0.34, -0.3]]) k.cyl(0.025, 0.018, 0.12, C.darkWood, lx, 0.06, lz, { parent: g, ...quiet }, 6)
  return g
}

/** Café or meeting chair: round seat, a bentwood back, four slim legs. */
export function bistroChair(k: Kit, parent: Object3D, x: number, z: number, ry: number, wood = C.oak) {
  const g = k.at(x, z, ry, 0, parent)
  k.cyl(0.2, 0.2, 0.05, wood, 0, 0.42, 0, { parent: g }, 14)
  k.soft(0.4, 0.3, 0.05, 0.02, wood, 0, 0.66, -0.19, { parent: g })
  for (const [lx, lz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) k.cyl(0.016, 0.014, 0.41, C.charcoal, lx, 0.2, lz, { parent: g, ...quiet }, 5)
  return g
}

/** A lamp hanging from the ceiling on a cord: glows at night. */
export function pendant(k: Kit, out: LevelOut, x: number, z: number, y: number, kind: 'dome' | 'cone' | 'globe' = 'dome', color = '#2f3a40') {
  const cord = CEILING - y - 0.12
  k.cyl(0.006, 0.006, cord, '#2a2a2a', x, y + 0.12 + cord / 2, z, quiet, 4)
  k.cyl(0.05, 0.05, 0.02, color, x, CEILING - 0.01, z, quiet, 8)
  if (kind === 'globe') {
    k.ball(0.14, '#ffffff', x, y, z, { mat: 'shade', ...quiet }, 12)
  } else if (kind === 'cone') {
    k.add(new ConeGeometry(0.16, 0.22, 16, 1, true), color, x, y + 0.03, z, { ...quiet, mat: 'glossy' })
    k.cyl(0.13, 0.13, 0.01, '#ffffff', x, y - 0.075, z, { mat: 'shade', ...quiet }, 14)
  } else {
    k.add(new CylinderGeometry(0.06, 0.26, 0.2, 18, 1, true), color, x, y + 0.02, z, { ...quiet, mat: 'glossy' })
    k.cyl(0.24, 0.24, 0.01, '#ffffff', x, y - 0.075, z, { mat: 'shade', ...quiet }, 18)
  }
  out.lampGlows.push(new Vector3(x, y - 0.12, z))
}

/** Arc floor lamp with a fabric shade. */
export function floorLamp(k: Kit, out: LevelOut, x: number, z: number, ry = 0) {
  const g = k.at(x, z, ry)
  k.cyl(0.16, 0.18, 0.04, '#d8d0c2', 0, 0.02, 0, { parent: g, mat: 'glossy' }, 16)
  k.cyl(0.015, 0.015, 1.5, C.charcoal, 0, 0.77, 0, { parent: g, ...quiet }, 6)
  k.add(new CylinderGeometry(0.17, 0.24, 0.3, 18, 1, true), '#ffffff', 0, 1.62, 0, { parent: g, mat: 'shade' })
  out.lampGlows.push(new Vector3(x, 1.62, z))
}

/** Big plant in a planter: an olive-like tree for the lobby or the terrace. */
export function indoorTree(k: Kit, parent: Object3D, x: number, z: number, scale = 1, pot = '#d8d0c2') {
  const g = k.at(x, z, 0.4, 0, parent)
  g.scale.setScalar(scale)
  k.cyl(0.46, 0.38, 0.7, pot, 0, 0.35, 0, { parent: g, mat: 'glossy' }, 18)
  k.cyl(0.42, 0.42, 0.03, '#5a4334', 0, 0.69, 0, { parent: g, ...quiet }, 16)
  k.cyl(0.06, 0.09, 1.3, '#7a5a40', 0, 1.3, 0, { parent: g, rz: 0.08 }, 7)
  k.cyl(0.04, 0.05, 0.7, '#7a5a40', 0.18, 1.9, 0.05, { parent: g, rz: -0.6 }, 6)
  const puffs: [number, number, number, number, string][] = [
    [0, 2.35, 0, 0.62, C.leaf],
    [0.5, 2.15, 0.15, 0.45, C.leafDark],
    [-0.45, 2.1, -0.1, 0.48, C.leafLight],
    [0.1, 2.75, -0.15, 0.42, C.leafLight],
    [-0.2, 2.5, 0.38, 0.38, C.leaf],
  ]
  for (const [px, py, pz, r, color] of puffs) k.ball(r, color, px, py, pz, { parent: g, s: [1, 0.82, 1] }, 10)
}

/** Narrow shelf of books on a wall, at height y. */
export function wallShelf(k: Kit, parent: Object3D, x: number, y: number, z: number, w: number, seed: number) {
  k.box(w, 0.03, 0.22, C.oak, x, y, z, { parent })
  let cursor = x - w / 2 + 0.05
  let i = seed
  while (cursor < x + w / 2 - 0.15) {
    const t = 0.045 + ((i * 37) % 4) * 0.01
    const h = 0.18 + ((i * 53) % 5) * 0.02
    k.box(t, h, 0.16, BOOK_COLORS[i % BOOK_COLORS.length], cursor + t / 2, y + 0.015 + h / 2, z, { parent, ...quiet })
    cursor += t + 0.004
    i++
  }
}
