import { Color, CylinderGeometry, Group } from 'three'
import { seeded } from '../../domain/simulation'
import type { Kit, Opts } from './kit'

// The neighbourhood behind the tower: blocks of Madrid-style flats (iron balconies, awnings over the
// shops, water tanks on the roofs) mixed with a few glass offices. Everything is unlit and tinted with
// the time of day like the rest of the outdoors; the windows have a material of their own so that
// some of them light up at night. Colours fade into the haze with distance.

const OUT: Opts = { mat: 'surface', shadow: false }
const LIT: Opts = { mat: 'windows', shadow: false }
const HAZE = new Color('#c9d6e6')
const FACADES = ['#ecdcc2', '#e0b28c', '#cf8f6c', '#f1e6d2', '#e9c99c', '#d9c7ae', '#c9a487', '#f3d9b8']
const AWNINGS = ['#3f8f8b', '#c8765a', '#dca945', '#6b5b95', '#b94a48', '#355c7d']
const STOREY = 3.1
const tmp = new Color()

/** Facade colour faded towards the sky by `haze` (0 = near, 1 = lost in the haze). */
const hazed = (color: string, haze: number) => '#' + tmp.set(color).lerp(HAZE, haze).getHexString()

interface Block {
  x: number
  z: number
  w: number
  d: number
  storeys: number
  /** Which side faces the tower (and the camera): +1 the right side, -1 the left one, 0 none. */
  side: number
  haze: number
}

/** Classic block of flats: storeys of windows with balconies, shops with awnings at street level. */
function flats(k: Kit, b: Block, rnd: () => number) {
  const g = k.at(b.x, b.z)
  const h = b.storeys * STOREY + 1.2
  const facade = hazed(FACADES[Math.floor(rnd() * FACADES.length)], b.haze)
  const trim = hazed('#f6efe3', b.haze)
  const dark = hazed('#4b4f57', b.haze)
  const iron = hazed('#2f3236', b.haze)
  const front = b.d / 2
  k.box(b.w, h, b.d, facade, 0, h / 2, 0, { ...OUT, parent: g })
  // Cornice and parapet.
  k.box(b.w + 0.3, 0.25, b.d + 0.3, trim, 0, h - 0.4, 0, { ...OUT, parent: g })
  k.box(b.w, 0.5, b.d, facade, 0, h + 0.25, 0, { ...OUT, parent: g })
  // Shops: dark glass fronts and a striped awning each.
  const shops = Math.max(1, Math.round(b.w / 4))
  const shopW = b.w / shops
  for (let i = 0; i < shops; i++) {
    const sx = -b.w / 2 + shopW * (i + 0.5)
    k.box(shopW - 0.8, 2.2, 0.06, rnd() < 0.5 ? dark : hazed('#6d7f8c', b.haze), sx, 1.2, front + 0.03, { ...(rnd() < 0.35 ? LIT : OUT), parent: g })
    k.box(shopW - 0.5, 0.08, 0.9, hazed(AWNINGS[Math.floor(rnd() * AWNINGS.length)], b.haze), sx, 2.55, front + 0.45, { ...OUT, parent: g, rx: 0.22 })
  }
  k.box(b.w + 0.05, 0.18, b.d + 0.05, trim, 0, 2.95, 0, { ...OUT, parent: g })
  // Upper storeys: tall windows, every other one with a little iron balcony.
  const cols = Math.max(2, Math.floor(b.w / 2.2))
  const step = b.w / cols
  for (let s = 0; s < b.storeys; s++) {
    const y = 3.2 + s * STOREY + 1.15
    for (let c = 0; c < cols; c++) {
      const wx = -b.w / 2 + step * (c + 0.5)
      k.box(0.95, 1.55, 0.05, rnd() < 0.42 ? '#ffffff' : dark, wx, y, front + 0.03, rnd() < 0.42 ? { ...LIT, parent: g } : { ...OUT, parent: g })
      k.box(1.15, 0.1, 0.12, trim, wx, y - 0.82, front + 0.05, { ...OUT, parent: g })
      if ((c + s) % 2 === 0) {
        k.box(1.3, 0.08, 0.5, trim, wx, y - 0.78, front + 0.25, { ...OUT, parent: g })
        k.box(1.3, 0.55, 0.03, iron, wx, y - 0.48, front + 0.5, { ...OUT, parent: g })
      }
    }
    // Windows down the side that faces the tower.
    if (b.side !== 0) {
      const sideCols = Math.max(1, Math.floor(b.d / 3))
      for (let c = 0; c < sideCols; c++) {
        const wz = -b.d / 2 + (b.d / sideCols) * (c + 0.5)
        const lit = rnd() < 0.4
        k.box(0.05, 1.5, 0.9, lit ? '#ffffff' : dark, b.side * (b.w / 2 + 0.03), y, wz, { ...(lit ? LIT : OUT), parent: g })
      }
    }
  }
  roof(k, g, b, h + 0.5, rnd)
}

/** Glass office: a curtain wall with mullions and a lighter band every storey. */
function glassOffice(k: Kit, b: Block, rnd: () => number) {
  const g = k.at(b.x, b.z)
  const storeys = Math.min(7, b.storeys + 1)
  const h = storeys * 3.4
  const glass = hazed(rnd() < 0.5 ? '#7fa3bf' : '#8fb5b0', b.haze)
  const frame = hazed('#e9edf0', b.haze)
  const front = b.d / 2
  k.box(b.w, h, b.d, glass, 0, h / 2, 0, { ...OUT, parent: g })
  for (let s = 1; s <= storeys; s++) {
    k.box(b.w + 0.08, 0.22, b.d + 0.08, frame, 0, s * 3.4 - 0.1, 0, { ...OUT, parent: g })
    // A few offices still lit at night.
    for (let x = -b.w / 2 + 0.75; x < b.w / 2 - 0.5; x += 1.5) {
      if (rnd() < 0.22) k.box(1.3, 2.4, 0.04, '#d9d2c4', x, s * 3.4 - 1.7, front + 0.02, { ...LIT, parent: g })
    }
  }
  for (let x = -b.w / 2; x <= b.w / 2 + 0.01; x += 1.5) k.box(0.08, h, 0.08, frame, x, h / 2, front + 0.02, { ...OUT, parent: g })
  k.box(b.w * 0.6, 1.2, b.d * 0.6, frame, 0, h + 0.6, 0, { ...OUT, parent: g })
  if (rnd() < 0.7) k.cyl(0.05, 0.05, 4, hazed('#9aa0a6', b.haze), b.w * 0.2, h + 3, 0, { ...OUT, parent: g }, 5)
}

/** Roof clutter: water tanks on legs, air-conditioning units, an aerial or two. */
function roof(k: Kit, g: Group, b: Block, y: number, rnd: () => number) {
  const metal = hazed('#a7adb3', b.haze)
  const tank = hazed('#d8d2c6', b.haze)
  if (rnd() < 0.7) {
    const tx = (rnd() - 0.5) * (b.w - 3)
    for (const [lx, lz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) k.box(0.1, 1.2, 0.1, metal, tx + lx, y + 0.6, lz, { ...OUT, parent: g })
    k.add(new CylinderGeometry(0.95, 0.95, 1.6, 12), tank, tx, y + 2.0, 0, { ...OUT, parent: g })
    k.add(new CylinderGeometry(0.98, 0.7, 0.4, 12), tank, tx, y + 3.0, 0, { ...OUT, parent: g })
  }
  for (let i = 0; i < 3; i++) if (rnd() < 0.6) k.box(1.0, 0.7, 0.8, metal, (rnd() - 0.5) * (b.w - 2), y + 0.35, (rnd() - 0.5) * (b.d - 2), { ...OUT, parent: g })
  if (rnd() < 0.5) {
    const ax = (rnd() - 0.5) * (b.w - 2)
    k.cyl(0.03, 0.03, 2.4, metal, ax, y + 1.2, 0, { ...OUT, parent: g }, 4)
    k.box(1.2, 0.04, 0.04, metal, ax, y + 2.1, 0, { ...OUT, parent: g })
    k.box(0.8, 0.04, 0.04, metal, ax, y + 1.7, 0, { ...OUT, parent: g })
  }
}

/** A street of trees and lampposts in front of the blocks. */
function backStreet(k: Kit, z0: number, z1: number) {
  k.box(200, 0.02, z1 - z0, '#5b5f66', 0, -0.012, (z0 + z1) / 2, OUT)
  for (let x = -90; x < 90; x += 3) k.box(1.5, 0.025, 0.12, '#f2efe6', x, -0.002, (z0 + z1) / 2, OUT)
  for (const z of [z0 - 0.12, z1 + 0.12]) k.box(200, 0.12, 0.25, '#bdb5a8', 0, 0, z, OUT)
  k.box(200, 0.03, 2.2, '#d3cbbd', 0, -0.01, z0 - 1.2, OUT)
  k.box(200, 0.03, 2.4, '#d3cbbd', 0, -0.01, z1 + 1.3, OUT)
}

/**
 * The city behind the tower, from z0 (nearest street) backwards. Blocks right behind the tower stay
 * low so its roof terrace keeps a clear sky; they grow taller towards the sides.
 */
export function city(k: Kit, z0: number) {
  const rnd = seeded(77)
  const street = { z0, z1: z0 - 6 }
  backStreet(k, street.z1, street.z0)
  for (const [row, zFront, haze] of [[0, street.z1 - 2.6, 0.12], [1, street.z1 - 16, 0.38]] as const) {
    for (let x = -78; x < 78; ) {
      const w = 7 + rnd() * 7
      const d = 8 + rnd() * 3
      const cx = x + w / 2
      const behind = Math.abs(cx) < 24
      const storeys = behind ? 2 + Math.floor(rnd() * 2) + row * 2 : 3 + Math.floor(rnd() * 3) + row
      const side = Math.abs(cx) < 8 ? 0 : -Math.sign(cx)
      const block: Block = { x: cx, z: zFront - d / 2, w, d, storeys, side, haze: haze + Math.min(0.2, Math.abs(cx) / 400) }
      if (!behind && rnd() < 0.22) glassOffice(k, block, rnd)
      else flats(k, block, rnd)
      x += w + (rnd() < 0.3 ? 1.5 + rnd() * 2 : 0.2)
    }
  }
  // Street trees along the near pavement.
  for (let x = -70; x < 70; x += 6 + rnd() * 3) {
    const t = k.at(x, street.z1 - 1.2)
    k.cyl(0.09, 0.12, 1.6, '#7a5236', 0, 0.8, 0, { ...OUT, parent: t }, 6)
    k.ball(0.95, rnd() < 0.5 ? '#6fae5c' : '#5b964d', 0, 2.3, 0, { ...OUT, parent: t, s: [1, 0.9, 1] }, 9)
    k.ball(0.6, '#8cc66d', 0.35, 2.7, 0.2, { ...OUT, parent: t }, 8)
  }
}
