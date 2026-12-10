import {
  type BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  SphereGeometry,
  TorusGeometry,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Accessory } from '../world/themes'

// What each department's agents wear: one small mesh per kind, coloured per vertex so a single
// material serves them all. Geometry is in the frame of the joint it follows (the head, or the
// chest for the bow tie); the helmet is an ellipsoid centred 0.22 above the head joint.

export type AccessoryJoint = 'head' | 'spine'

const tint = new Color()

function painted(geometry: BufferGeometry, color: string): BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  tint.set(color)
  const count = g.getAttribute('position').count
  const data = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) data.set([tint.r, tint.g, tint.b], i * 3)
  g.setAttribute('color', new Float32BufferAttribute(data, 3))
  g.deleteAttribute('uv')
  return g
}

function merge(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts)
  if (!merged) throw new Error('accessory parts do not merge')
  for (const p of parts) p.dispose()
  return merged
}

const TOP = 0.46

function crown(): BufferGeometry {
  const gold = '#f2c230'
  const parts = [painted(new CylinderGeometry(0.11, 0.1, 0.07, 12, 1, true).translate(0, TOP + 0.02, 0), gold)]
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    parts.push(painted(new ConeGeometry(0.028, 0.07, 6).translate(Math.cos(a) * 0.1, TOP + 0.09, Math.sin(a) * 0.1), gold))
    parts.push(painted(new SphereGeometry(0.014, 6, 4).translate(Math.cos(a) * 0.1, TOP + 0.13, Math.sin(a) * 0.1), i % 2 ? '#e85d8a' : '#5cc8ff'))
  }
  return merge(parts)
}

function headphones(mic: boolean): BufferGeometry {
  const band = '#2f3238'
  const cup = mic ? '#f27420' : '#3fbf9a'
  const parts = [
    painted(new TorusGeometry(0.3, 0.02, 6, 24, Math.PI).scale(1, 0.92, 1).translate(0, 0.2, 0), band),
    painted(new CylinderGeometry(0.075, 0.075, 0.06, 14).rotateZ(Math.PI / 2).translate(0.3, 0.2, 0), cup),
    painted(new CylinderGeometry(0.075, 0.075, 0.06, 14).rotateZ(Math.PI / 2).translate(-0.3, 0.2, 0), cup),
  ]
  if (mic) {
    parts.push(painted(new CylinderGeometry(0.01, 0.01, 0.22, 5).rotateX(Math.PI / 2).rotateY(-0.5).translate(0.25, 0.12, 0.12), band))
    parts.push(painted(new SphereGeometry(0.03, 8, 6).translate(0.19, 0.12, 0.22), band))
  }
  return merge(parts)
}

function hardhat(): BufferGeometry {
  const yellow = '#f6c344'
  return merge([
    painted(new SphereGeometry(0.255, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.02, 0.6, 0.98).translate(0, 0.35, 0), yellow),
    painted(new CylinderGeometry(0.3, 0.3, 0.018, 20).scale(1, 1, 0.95).translate(0, 0.35, 0.02), yellow),
    painted(new SphereGeometry(0.05, 8, 6).scale(0.55, 0.45, 3.6).translate(0, 0.5, 0), '#e0a92e'),
  ])
}

function cap(): BufferGeometry {
  const green = '#3f8f5c'
  return merge([
    painted(new CylinderGeometry(0.27, 0.285, 0.07, 20, 1, true).translate(0, 0.36, 0), green),
    painted(new CylinderGeometry(0.2, 0.2, 0.015, 16, 1, false, -Math.PI / 2, Math.PI).rotateX(0.15).translate(0, 0.34, 0.19), '#7fd1a0'),
  ])
}

function beret(): BufferGeometry {
  return merge([
    painted(new SphereGeometry(0.25, 16, 8).scale(1, 0.3, 1).rotateZ(0.28).translate(0.04, TOP - 0.01, 0), '#d8343a'),
    painted(new CylinderGeometry(0.012, 0.012, 0.05, 5).translate(0.06, TOP + 0.08, 0), '#b02a2f'),
  ])
}

function bowtie(): BufferGeometry {
  const red = '#8a2433'
  return merge([
    painted(new ConeGeometry(0.045, 0.08, 4).rotateZ(-Math.PI / 2).translate(-0.045, 0.28, 0.135), red),
    painted(new ConeGeometry(0.045, 0.08, 4).rotateZ(Math.PI / 2).translate(0.045, 0.28, 0.135), red),
    painted(new SphereGeometry(0.022, 8, 6).translate(0, 0.28, 0.14), '#6b1c28'),
  ])
}

function flower(): BufferGeometry {
  const parts: BufferGeometry[] = []
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    parts.push(painted(new SphereGeometry(0.035, 8, 6).scale(1, 1, 0.5).translate(Math.cos(a) * 0.04, Math.sin(a) * 0.04, 0), '#f7a8c8'))
  }
  parts.push(painted(new SphereGeometry(0.026, 8, 6).translate(0, 0, 0.012), '#f6c344'))
  // On the side of the helmet, a little above the visor.
  return merge(parts).rotateY(0.9).translate(0.2, 0.4, 0.1)
}

/** Geometry and joint for each accessory. */
export function accessoryGeometry(kind: Accessory): { geometry: BufferGeometry; joint: AccessoryJoint } {
  switch (kind) {
    case 'crown':
      return { geometry: crown(), joint: 'head' }
    case 'headphones':
      return { geometry: headphones(false), joint: 'head' }
    case 'headset':
      return { geometry: headphones(true), joint: 'head' }
    case 'hardhat':
      return { geometry: hardhat(), joint: 'head' }
    case 'cap':
      return { geometry: cap(), joint: 'head' }
    case 'beret':
      return { geometry: beret(), joint: 'head' }
    case 'bowtie':
      return { geometry: bowtie(), joint: 'spine' }
    case 'flower':
      return { geometry: flower(), joint: 'head' }
  }
}
