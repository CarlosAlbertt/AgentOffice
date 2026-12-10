import { BufferAttribute, Color, ConeGeometry, CylinderGeometry, IcosahedronGeometry, PlaneGeometry, Vector3 } from 'three'
import { type Building, HALF_DEPTH } from '../../domain/building'
import { seeded } from '../../domain/simulation'
import type { BuiltBuilding } from './buildBuilding'
import type { Kit, Opts } from './kit'

// The garden around the building: a lawn with soft patches, a flagstone path with lampposts and
// benches, flower beds, a pond and a mix of trees. Everything outdoors is unlit ('surface') and
// tinted with the time of day, so it costs one draw call and darkens to moonlight at night.

const OUT: Opts = { mat: 'surface', shadow: false }
const GRASS_DARK = new Color('#78ad57')
const GRASS_LIGHT = new Color('#a9d27a')
const FLOWERS = ['#ffffff', '#ffd6e5', '#f28cb3', '#ffd166', '#c7b2e6', '#ff8a5c']

/** A tiny low-poly blob (20 triangles): flowers and leaves are many, and far from the camera. */
function dot(k: Kit, r: number, color: string, x: number, y: number, z: number, o: Opts = OUT) {
  return k.add(new IcosahedronGeometry(r, 0), color, x, y, z, { ...OUT, ...o })
}

/** Smooth, cheap 2D noise in 0..1 from a few sines: enough for patches on a lawn. */
function patches(x: number, z: number) {
  const n = Math.sin(x * 0.21 + Math.cos(z * 0.13) * 2) * 0.5 + Math.sin(z * 0.29 - x * 0.07) * 0.35 + Math.sin((x + z) * 0.53) * 0.15
  return Math.min(1, Math.max(0, n * 0.5 + 0.5))
}

function lawn(k: Kit) {
  const geometry = new PlaneGeometry(200, 140, 60, 42)
  const mesh = k.add(geometry, '#8dbf6a', 0, -0.03, 0, { ...OUT, rx: -Math.PI / 2 })
  const position = geometry.getAttribute('position')
  const colors = new Float32Array(position.count * 3)
  const c = new Color()
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const z = -position.getY(i)
    c.copy(GRASS_DARK).lerp(GRASS_LIGHT, patches(x, z))
    colors.set([c.r, c.g, c.b], i * 3)
  }
  mesh.geometry.setAttribute('color', new BufferAttribute(colors, 3))
}

function flowerClump(k: Kit, x: number, z: number, rnd: () => number, n = 6) {
  const color = FLOWERS[Math.floor(rnd() * FLOWERS.length)]
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2
    const r = rnd() * 0.35
    dot(k, 0.07, '#6aa555', x + Math.cos(a) * r, 0.03, z + Math.sin(a) * r, { s: [1, 0.5, 1] })
    dot(k, 0.06, rnd() < 0.2 ? '#ffffff' : color, x + Math.cos(a) * r, 0.1, z + Math.sin(a) * r)
  }
}

function bush(k: Kit, x: number, z: number, rnd: () => number, s = 1) {
  const g = k.at(x, z)
  g.scale.setScalar(s)
  k.ball(0.42, '#5f9a4f', 0, 0.3, 0, { ...OUT, parent: g, s: [1.2, 0.85, 1] }, 9)
  k.ball(0.3, '#78b860', 0.3, 0.38, 0.12, { ...OUT, parent: g }, 8)
  k.ball(0.28, '#4f8a43', -0.32, 0.28, -0.05, { ...OUT, parent: g }, 8)
  if (rnd() < 0.6) {
    const color = FLOWERS[1 + Math.floor(rnd() * (FLOWERS.length - 1))]
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + rnd()
      dot(k, 0.06, color, Math.cos(a) * 0.4, 0.42 + rnd() * 0.2, Math.sin(a) * 0.32 + 0.1, { parent: g })
    }
  }
}

type TreeKind = 'round' | 'pine' | 'fruit' | 'blossom'

function tree(k: Kit, x: number, z: number, kind: TreeKind, rnd: () => number, s = 1) {
  const t = k.at(x, z, rnd() * Math.PI)
  t.scale.setScalar(s)
  if (kind === 'pine') {
    k.cyl(0.1, 0.14, 0.8, '#6b4a33', 0, 0.4, 0, { ...OUT, parent: t }, 7)
    const tiers: [number, number, number][] = [[1.05, 1.1, 1.0], [0.82, 1.0, 1.65], [0.55, 0.85, 2.25]]
    for (const [r, h, y] of tiers) k.add(new ConeGeometry(r, h, 9), '#3f7a4f', 0, y, 0, { ...OUT, parent: t })
    k.add(new ConeGeometry(0.3, 0.5, 8), '#4f8f5c', 0, 2.75, 0, { ...OUT, parent: t })
    return
  }
  k.cyl(0.1, 0.15, 1.5, '#7a5236', 0, 0.75, 0, { ...OUT, parent: t }, 8)
  const leaf = kind === 'blossom' ? ['#f6bfd3', '#fbd7e4', '#ee9fbf'] : ['#6fae5c', '#8cc66d', '#5b964d']
  const puffs: [number, number, number, number][] = [[0, 2.0, 0, 0.9], [0.55, 2.35, 0.2, 0.62], [-0.55, 2.25, -0.15, 0.66], [0.05, 2.65, -0.25, 0.58], [-0.2, 1.75, 0.45, 0.5]]
  puffs.forEach(([px, py, pz, r], i) => k.ball(r, leaf[i % 3], px, py, pz, { ...OUT, parent: t }, 10))
  if (kind === 'fruit') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2
      dot(k, 0.09, i % 3 ? '#e85d3a' : '#f6a33a', Math.cos(a) * 0.85, 1.85 + (i % 3) * 0.3, Math.sin(a) * 0.75, { parent: t })
    }
  }
}

function lamppost(k: Kit, out: BuiltBuilding, x: number, z: number) {
  const g = k.at(x, z)
  k.cyl(0.14, 0.18, 0.18, '#2f3b35', 0, 0.09, 0, { ...OUT, parent: g }, 10)
  k.cyl(0.045, 0.06, 2.3, '#2f3b35', 0, 1.25, 0, { ...OUT, parent: g }, 8)
  k.add(new CylinderGeometry(0.16, 0.12, 0.34, 6, 1, true), '#ffffff', 0, 2.55, 0, { parent: g, mat: 'shade', shadow: false })
  k.add(new ConeGeometry(0.24, 0.2, 6), '#2f3b35', 0, 2.82, 0, { ...OUT, parent: g })
  k.ball(0.04, '#2f3b35', 0, 2.95, 0, { ...OUT, parent: g }, 6)
  out.lampGlows.push(new Vector3(x, 2.55, z))
}

function bench(k: Kit, x: number, z: number, ry: number) {
  const g = k.at(x, z, ry)
  for (let i = 0; i < 3; i++) k.box(1.4, 0.04, 0.11, '#b07a4f', 0, 0.42, -0.14 + i * 0.13, { ...OUT, parent: g })
  for (let i = 0; i < 2; i++) k.box(1.4, 0.1, 0.03, '#b07a4f', 0, 0.62 + i * 0.14, -0.24, { ...OUT, parent: g, rx: -0.12 })
  for (const s of [-1, 1]) {
    k.box(0.05, 0.42, 0.36, '#2f3b35', s * 0.62, 0.21, -0.03, { ...OUT, parent: g })
    k.box(0.05, 0.4, 0.04, '#2f3b35', s * 0.62, 0.65, -0.26, { ...OUT, parent: g, rx: -0.12 })
  }
}

function pond(k: Kit, x: number, z: number, rnd: () => number) {
  const g = k.at(x, z)
  k.cyl(2.3, 2.3, 0.04, '#8a7f6e', 0, -0.0, 0, { ...OUT, parent: g, s: [1, 1, 0.62] }, 28)
  k.cyl(2.1, 2.1, 0.05, '#6fb8cf', 0, 0.005, 0, { ...OUT, parent: g, s: [1, 1, 0.6] }, 28)
  k.cyl(1.5, 1.5, 0.052, '#8fd0e0', 0.25, 0.008, -0.1, { ...OUT, parent: g, s: [1, 1, 0.5] }, 24)
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2
    dot(k, 0.16 + rnd() * 0.08, i % 3 ? '#c9c0b0' : '#b3a998', Math.cos(a) * 2.3, 0.04, Math.sin(a) * 1.43, { parent: g, s: [1, 0.5, 1] })
  }
  for (const [px, pz] of [[-0.8, 0.2], [0.6, 0.5], [0.1, -0.5]]) {
    k.cyl(0.22, 0.22, 0.02, '#5f9a4f', px, 0.04, pz, { ...OUT, parent: g }, 12)
    k.ball(0.05, '#f6bfd3', px + 0.05, 0.08, pz, { ...OUT, parent: g }, 6)
  }
  for (let i = 0; i < 6; i++) k.cyl(0.015, 0.02, 0.7 + rnd() * 0.4, '#6c8f4a', 1.7 + rnd() * 0.4, 0.4, -0.6 + rnd() * 0.5, { ...OUT, parent: g, rz: (rnd() - 0.5) * 0.3 }, 4)
}

/** Lawn, front garden, path and trees around the building. */
export function outdoors(k: Kit, out: BuiltBuilding, b: Building) {
  const rnd = seeded(2024)
  const H = HALF_DEPTH
  const { x0, x1 } = b.bounds
  lawn(k)

  // Flower bed along the front wall: tidy rows, one colour per stretch, a little hedge every so often.
  const bedZ = H + 0.75
  k.box(x1 - x0 + 0.4, 0.08, 0.8, '#8b6a4c', 0, 0.0, bedZ, OUT)
  k.box(x1 - x0 + 0.5, 0.1, 0.08, '#cfc4b3', 0, 0.02, bedZ + 0.44, OUT)
  let stretch = 0
  for (let x = x0 + 0.3; x < x1 - 0.2; x += 2.2, stretch++) {
    if (stretch % 4 === 3) {
      bush(k, x + 1.0, bedZ, rnd, 0.6)
      continue
    }
    const color = FLOWERS[1 + (stretch % (FLOWERS.length - 1))]
    for (let fx = x + 0.15; fx < Math.min(x + 2.1, x1 - 0.2); fx += 0.26) {
      for (const row of [-0.2, 0.05, 0.28]) {
        const fz = bedZ + row + (rnd() - 0.5) * 0.06
        dot(k, 0.075, '#5f9a4f', fx, 0.08, fz, { s: [1, 0.7, 1] })
        dot(k, 0.055, rnd() < 0.12 ? '#ffffff' : color, fx + 0.01, 0.17, fz)
      }
    }
  }

  // Flagstone path with lampposts and benches.
  const pathZ = H + 2.6
  for (let x = x0 - 6; x < x1 + 6; x += 0.72) {
    for (const row of [-0.33, 0.33]) {
      if (rnd() < 0.08) continue
      const shade = ['#ddd3c3', '#d2c7b5', '#e6ddcf'][Math.floor(rnd() * 3)]
      k.add(new CylinderGeometry(0.3, 0.3, 0.03, 7), shade, x + (row > 0 ? 0.36 : 0) + (rnd() - 0.5) * 0.12, -0.012, pathZ + row + (rnd() - 0.5) * 0.1, {
        ...OUT,
        ry: rnd() * Math.PI,
        s: [1, 1, 0.85],
      })
    }
  }
  for (let x = x0 + 2; x < x1 - 1; x += 9) {
    lamppost(k, out, x, pathZ + 0.95)
    bench(k, x + 2.2, pathZ + 1.25, Math.PI)
    bush(k, x - 1.6, pathZ + 1.3, rnd, 0.7)
  }

  // The garden in front: a pond, trees, bushes and flowers, kept clear of the path.
  const pondX = x0 + 7
  const pondZ = H + 6.6
  pond(k, pondX, pondZ, rnd)
  const kinds: TreeKind[] = ['round', 'pine', 'fruit', 'round', 'blossom', 'pine']
  let i = 0
  for (let x = x0 - 5; x <= x1 + 5; x += 3.6 + rnd() * 2.2) {
    const z = H + 5.2 + rnd() * 5
    if (Math.abs(x - pondX) < 3.4 && z < pondZ + 2.6) continue
    tree(k, x, z, kinds[i++ % kinds.length], rnd, 0.8 + rnd() * 0.35)
    if (rnd() < 0.7) bush(k, x + 1.6, z - 1.1, rnd, 0.8)
  }
  for (let n = 0; n < 40; n++) {
    const x = x0 - 6 + rnd() * (x1 - x0 + 12)
    const z = H + 4.4 + rnd() * 9
    if (Math.abs(x - pondX) < 2.8 && Math.abs(z - pondZ) < 1.9) continue
    flowerClump(k, x, z, rnd, 9)
  }
  // Along the sides of the building.
  for (const side of [-1, 1]) {
    const x = side === -1 ? x0 - 2.2 : x1 + 2.2
    for (let z = -H + 1; z < H; z += 3.4) tree(k, x + side * rnd() * 1.5, z, kinds[i++ % kinds.length], rnd, 0.75 + rnd() * 0.3)
  }
}
