import { BufferAttribute, Color, ConeGeometry, CylinderGeometry, IcosahedronGeometry, type Object3D, PlaneGeometry, Vector3 } from 'three'
import { BACK_Z, type Building, FRONT_Z, HALF_WIDTH } from '../../domain/building'
import { seeded } from '../../domain/simulation'
import { city } from './city'
import type { Kit, LevelOut, Opts } from './kit'

// Around the tower: a paved plaza with planters, flags and lampposts in front of the entrance, a
// street with parked cars, gardens with a pond and trees on both sides. Everything outdoors is
// unlit ('surface') and tinted with the time of day, so it costs one draw call and darkens to
// moonlight at night.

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

function lamppost(k: Kit, out: LevelOut, x: number, z: number) {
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

/** A small rounded car: bumpers, mirrors, lights, a tinted glasshouse. Front towards +x. */
function car(k: Kit, x: number, z: number, color: string, ry = 0) {
  const g = k.at(x, z, ry)
  k.soft(1.9, 0.5, 0.95, 0.18, color, 0, 0.42, 0, { ...OUT, parent: g })
  k.soft(1.05, 0.42, 0.85, 0.16, color, -0.1, 0.82, 0, { ...OUT, parent: g })
  k.box(1.0, 0.3, 0.87, '#9fc3d6', -0.1, 0.84, 0, { ...OUT, parent: g, s: [0.98, 1, 1] })
  k.box(0.04, 0.26, 0.8, '#7fa6bd', 0.42, 0.85, 0, { ...OUT, parent: g, rz: 0.5 })
  for (const s of [-1, 1]) {
    k.box(0.12, 0.12, 0.98, '#3a3d44', s * 0.95, 0.27, 0, { ...OUT, parent: g })
    k.box(0.08, 0.06, 0.1, color, 0.3, 0.72, s * 0.5, { ...OUT, parent: g })
  }
  for (const [wx, wz] of [[-0.62, 0.45], [0.62, 0.45], [-0.62, -0.45], [0.62, -0.45]]) {
    k.cyl(0.19, 0.19, 0.14, '#2b2d31', wx, 0.19, wz, { ...OUT, parent: g, rx: Math.PI / 2 }, 12)
    k.cyl(0.09, 0.09, 0.15, '#c9ced4', wx, 0.19, wz, { ...OUT, parent: g, rx: Math.PI / 2 }, 8)
  }
  for (const s of [-1, 1]) {
    for (const lz of [-0.3, 0.3]) k.box(0.04, 0.08, 0.18, s > 0 ? '#fff4c2' : '#e05a4f', s * 0.95, 0.48, lz, { ...OUT, parent: g })
  }
  return g
}

/** Traffic light on a pole, facing the road (+z rotated by ry). */
function trafficLight(k: Kit, x: number, z: number, ry: number) {
  const g = k.at(x, z, ry)
  k.cyl(0.05, 0.06, 2.6, '#3a3f44', 0, 1.3, 0, { ...OUT, parent: g }, 8)
  k.box(0.26, 0.72, 0.22, '#2c3034', 0, 2.75, 0.06, { ...OUT, parent: g })
  for (const [i, color] of ['#e05a4f', '#e9b44c', '#5fcf7a'].entries()) k.cyl(0.07, 0.07, 0.04, i === 2 ? color : '#4a4f55', 0, 2.97 - i * 0.22, 0.18, { ...OUT, parent: g, rx: Math.PI / 2 }, 10)
  k.box(0.22, 0.3, 0.16, '#2c3034', 0, 1.2, 0.08, { ...OUT, parent: g })
  k.box(0.12, 0.12, 0.02, '#5fcf7a', 0, 1.22, 0.17, { ...OUT, parent: g })
}

/** Bus stop: glass shelter, bench, timetable and a sign on a pole. */
function busStop(k: Kit, x: number, z: number) {
  const g = k.at(x, z, Math.PI)
  k.box(3.2, 0.06, 1.3, '#d8dde1', 0, 2.35, 0, { ...OUT, parent: g })
  for (const s of [-1, 1]) k.box(0.06, 2.35, 0.06, '#8d9299', s * 1.55, 1.175, -0.55, { ...OUT, parent: g })
  k.box(3.1, 1.9, 0.03, '#bcd6e2', 0, 1.25, -0.58, { ...OUT, parent: g })
  k.box(1.1, 1.6, 0.05, '#f3ead9', 1.0, 1.25, -0.54, { ...OUT, parent: g })
  k.box(0.9, 0.5, 0.06, '#3f8f8b', 1.0, 1.7, -0.5, { ...OUT, parent: g })
  k.box(1.8, 0.06, 0.4, '#b07a4f', -0.5, 0.48, -0.3, { ...OUT, parent: g })
  for (const s of [-1, 1]) k.box(0.05, 0.46, 0.35, '#3a3f44', -0.5 + s * 0.8, 0.23, -0.3, { ...OUT, parent: g })
  k.cyl(0.04, 0.04, 2.8, '#8d9299', 1.9, 1.4, 0.4, { ...OUT, parent: g }, 6)
  k.cyl(0.28, 0.28, 0.05, '#3f8f8b', 1.9, 2.8, 0.4, { ...OUT, parent: g, rx: Math.PI / 2 }, 16)
}

function bin(k: Kit, x: number, z: number) {
  k.cyl(0.2, 0.17, 0.7, '#2f5f4f', x, 0.35, z, OUT, 10)
  k.cyl(0.22, 0.22, 0.05, '#264c40', x, 0.72, z, OUT, 10)
}

function hydrant(k: Kit, x: number, z: number) {
  k.cyl(0.09, 0.11, 0.5, '#d9483b', x, 0.25, z, OUT, 8)
  k.ball(0.1, '#d9483b', x, 0.52, z, OUT, 8)
  k.cyl(0.04, 0.04, 0.3, '#c23a2f', x, 0.32, z, { ...OUT, rz: Math.PI / 2 }, 6)
}

function flag(k: Kit, x: number, z: number, color: string, stripe: string) {
  k.cyl(0.04, 0.05, 6.5, '#d8dde1', x, 3.25, z, OUT, 8)
  k.ball(0.07, '#c9a24a', x, 6.55, z, OUT, 8)
  const g = k.at(x + 0.62, z, 0, 5.85)
  k.box(1.2, 0.8, 0.02, color, 0, 0, 0, { ...OUT, parent: g, ry: 0.15 })
  k.box(1.2, 0.18, 0.025, stripe, 0, -0.1, 0, { ...OUT, parent: g, ry: 0.15 })
}

/** A car that drives along the street: its group moves at `speed` (m/s, the sign is the direction). */
export interface Traffic {
  car: Object3D
  speed: number
}

/** Lawn, the entrance plaza, the street and the gardens around the tower. Returns the moving cars. */
export function outdoors(k: Kit, out: LevelOut, b: Building): Traffic[] {
  const rnd = seeded(2024)
  const W = HALF_WIDTH
  const F = FRONT_Z
  const { x0, x1 } = b.bounds
  lawn(k)

  // Plaza: pale paving with joints from the building to the street.
  const plaza = { z0: F + 0.15, z1: F + 7.2 }
  const pw = 2 * W + 8
  k.box(pw, 0.04, plaza.z1 - plaza.z0, '#ddd5c8', 0, -0.01, (plaza.z0 + plaza.z1) / 2, OUT)
  for (let x = -pw / 2; x <= pw / 2; x += 1.2) k.box(0.025, 0.045, plaza.z1 - plaza.z0, '#c9c0b2', x, -0.008, (plaza.z0 + plaza.z1) / 2, OUT)
  for (let z = plaza.z0 + 1.2; z < plaza.z1; z += 1.2) k.box(pw, 0.045, 0.025, '#c9c0b2', 0, -0.008, z, OUT)

  // Planters with flowers along the plaza, a gap in front of the entrance.
  const bedZ = F + 4.3
  let stretch = 0
  for (let x = x0 - 3; x < x1 + 3; x += 3.2, stretch++) {
    if (Math.abs(x + 1.6 - -10.2) < 2.6) continue
    const cx = x + 1.6
    k.box(2.8, 0.45, 0.9, '#cfc6b8', cx, 0.225, bedZ, OUT)
    k.box(2.65, 0.04, 0.75, '#6b4f3a', cx, 0.45, bedZ, OUT)
    const color = FLOWERS[1 + (stretch % (FLOWERS.length - 1))]
    if (stretch % 3 === 2) {
      bush(k, cx - 0.6, bedZ, rnd, 0.55)
      bush(k, cx + 0.6, bedZ, rnd, 0.5)
      continue
    }
    for (let fx = cx - 1.15; fx <= cx + 1.15; fx += 0.24) {
      for (const row of [-0.2, 0.05, 0.25]) {
        const fz = bedZ + row + (rnd() - 0.5) * 0.06
        dot(k, 0.075, '#5f9a4f', fx, 0.5, fz, { s: [1, 0.7, 1] })
        dot(k, 0.055, rnd() < 0.12 ? '#ffffff' : color, fx + 0.01, 0.58, fz)
      }
    }
  }
  for (let x = x0 + 1; x < x1; x += 8.5) {
    lamppost(k, out, x, F + 6.4)
    bench(k, x + 2.4, F + 6.6, Math.PI)
  }
  for (const [i, x] of [-15.4, -14.0, -12.6].entries()) flag(k, x, F + 2.6, ['#3f8f8b', '#f3ead9', '#c8765a'][i], ['#f3ead9', '#3f8f8b', '#f3ead9'][i])
  // Bike rack by the entrance.
  for (let i = 0; i < 4; i++) {
    const g = k.at(-6.2 + i * 0.55, F + 2.4)
    k.add(new CylinderGeometry(0.3, 0.3, 0.05, 12, 1, true, -Math.PI / 2, Math.PI), '#8d9299', 0, 0.3, 0, { ...OUT, parent: g, rz: Math.PI / 2, ry: Math.PI / 2 })
  }

  // Street: kerb, asphalt with a dashed line, a zebra crossing to the entrance, parked cars.
  const road = { z0: F + 7.6, z1: F + 13.2 }
  const rz = (road.z0 + road.z1) / 2
  k.box(200, 0.12, 0.25, '#bdb5a8', 0, 0.0, road.z0 - 0.12, OUT)
  k.box(200, 0.02, road.z1 - road.z0, '#5b5f66', 0, -0.015, rz, OUT)
  for (let x = -60; x < 60; x += 3) k.box(1.5, 0.025, 0.12, '#f2efe6', x, -0.004, rz, OUT)
  for (let i = 0; i < 7; i++) k.box(0.45, 0.025, road.z1 - road.z0 - 0.6, '#f2efe6', -11.7 + i * 0.5, -0.003, rz, OUT)
  k.box(200, 0.12, 0.25, '#bdb5a8', 0, 0.0, road.z1 + 0.12, OUT)
  k.box(200, 0.03, 2.4, '#d3cbbd', 0, -0.012, road.z1 + 1.45, OUT)
  // Edge lines, manholes, kerb-side details.
  for (const z of [road.z0 + 0.35, road.z1 - 0.35]) k.box(200, 0.022, 0.08, '#e9e4d8', 0, -0.006, z, OUT)
  for (let x = -40; x < 40; x += 13) k.cyl(0.32, 0.32, 0.03, '#4a4e55', x + 2, -0.002, rz + 1.6, OUT, 14)
  // Parked on the right-hand side of each direction.
  const cars: [number, string][] = [[-26, '#e9a23b'], [-4, '#5cc8ff'], [7.5, '#f28cb3'], [19, '#9db59a'], [31, '#f3ead9']]
  for (const [x, color] of cars) car(k, x, road.z0 + 1.0, color, Math.PI)
  car(k, -16, road.z1 - 1.1, '#c8765a')
  trafficLight(k, -12.4, road.z0 - 0.5, 0)
  trafficLight(k, -8.0, road.z1 + 0.5, Math.PI)
  busStop(k, 12, road.z1 + 1.5)
  for (const x of [-20, 4, 24]) bin(k, x, road.z1 + 0.7)
  hydrant(k, -2.5, road.z0 - 0.45)
  hydrant(k, 27, road.z1 + 0.5)
  // Lampposts on the far pavement too.
  for (let x = x0 - 6; x < x1 + 6; x += 10) lamppost(k, out, x, road.z1 + 0.6)
  // Moving traffic: two lanes, right-hand driving (towards the camera is +z).
  const traffic: Traffic[] = [
    { car: car(k, -40, rz + 0.75, '#e86f5a'), speed: 4.2 },
    { car: car(k, 10, rz + 0.75, '#f3ead9'), speed: 3.6 },
    { car: car(k, 30, rz - 0.8, '#6b8fd6', Math.PI), speed: -4.0 },
    { car: car(k, -18, rz - 0.8, '#8a6bd1', Math.PI), speed: -3.3 },
  ]

  // Gardens on both sides of the tower: a pond on the left, trees and flowers all around.
  pond(k, x0 - 7.5, -0.5, rnd)
  const kinds: TreeKind[] = ['round', 'pine', 'fruit', 'round', 'blossom', 'pine']
  let i = 0
  for (const side of [-1, 1]) {
    const edge = side < 0 ? x0 - 2.6 : x1 + 2.6
    for (let z = -6; z < F + 6; z += 3.6) {
      if (side < 0 && Math.abs(z - -0.5) < 2.6) continue
      tree(k, edge + side * rnd() * 1.6, z, kinds[i++ % kinds.length], rnd, 0.8 + rnd() * 0.35)
    }
    for (let z = -5; z < F + 5; z += 4.2) tree(k, edge + side * (6 + rnd() * 4), z, kinds[i++ % kinds.length], rnd, 0.85 + rnd() * 0.3)
    for (let n = 0; n < 14; n++) flowerClump(k, edge + side * (1 + rnd() * 9), -6 + rnd() * 14, rnd, 8)
    for (let n = 0; n < 4; n++) bush(k, edge + side * (0.8 + rnd() * 2), -5 + n * 3, rnd, 0.8)
  }
  // The neighbourhood behind the tower.
  city(k, BACK_Z - 7.5)

  // Behind the street: a row of trees along the far pavement.
  for (let x = x0 - 12; x < x1 + 12; x += 5.5 + rnd() * 2) tree(k, x, road.z1 + 3.6 + rnd() * 1.2, kinds[i++ % kinds.length], rnd, 0.9 + rnd() * 0.3)
  return traffic
}
