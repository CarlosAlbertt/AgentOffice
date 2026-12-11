import {
  type BufferGeometry,
  CapsuleGeometry,
  CircleGeometry,
  CylinderGeometry,
  LatheGeometry,
  Object3D,
  OctahedronGeometry,
  SphereGeometry,
  Vector2,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Pose } from '../../domain/simulation'

// A light chibi for crowds: the same silhouette as the department mascots (helmet with a visor,
// hoodie, stubby limbs) in a dozen shapes. One rig of Object3D joints is posed per agent and its
// world matrices are copied into instanced meshes, so 30 agents cost ten draw calls.

export const PARTS = ['legL', 'legR', 'torso', 'armL', 'armR', 'helmet', 'visor', 'eyeL', 'eyeR', 'antenna', 'tip', 'marker', 'blob', 'cheeks'] as const
export type Part = (typeof PARTS)[number]

const HEAD_SCALE: [number, number, number] = [1.08, 0.9, 0.98]

/** Geometry of each part, already offset from its joint. */
export function partGeometries(): Record<Part, BufferGeometry> {
  const leg = new CapsuleGeometry(0.065, 0.13, 4, 10).translate(0, -0.13, 0)
  const torso = new LatheGeometry(
    [[0.13, 0], [0.155, 0.05], [0.165, 0.14], [0.17, 0.22], [0.145, 0.28], [0.09, 0.31], [0.04, 0.32]].map(([x, y]) => new Vector2(x, y)),
    18,
  ).scale(1, 1, 0.82)
  const arm = mergeGeometries([
    new CapsuleGeometry(0.05, 0.13, 4, 8).translate(0, -0.1, 0),
    new SphereGeometry(0.058, 10, 8).translate(0, -0.21, 0),
  ]) as BufferGeometry
  const helmet = new SphereGeometry(0.27, 24, 16).scale(...HEAD_SCALE).translate(0, 0.22, 0)
  const visor = new SphereGeometry(0.273, 24, 12, Math.PI / 2 - 0.95, 1.9, 1.0, 1.05).scale(...HEAD_SCALE).translate(0, 0.22, 0)
  const eye = new SphereGeometry(0.038, 10, 8).scale(1, 1.4, 0.55)
  const antenna = new CylinderGeometry(0.01, 0.01, 0.16, 5).translate(0, 0.5, 0)
  const tip = new SphereGeometry(0.035, 10, 8).translate(0, 0.6, 0)
  const marker = new OctahedronGeometry(0.085, 0).scale(1, 1.35, 1)
  const blob = new CircleGeometry(0.3, 20).rotateX(-Math.PI / 2)
  // Blush under the eyes, lying on the visor.
  const cheek = (side: number) => new SphereGeometry(0.036, 10, 6).scale(1.25, 0.7, 0.25).rotateY(side * 0.56).translate(side * 0.14, 0.17, 0.236)
  const cheeks = mergeGeometries([cheek(1), cheek(-1)]) as BufferGeometry
  return { legL: leg, legR: leg.clone(), torso, armL: arm, armR: arm.clone(), helmet, visor, eyeL: eye, eyeR: eye.clone(), antenna, tip, marker, blob, cheeks }
}

export interface Rig {
  root: Object3D
  hips: Object3D
  spine: Object3D
  head: Object3D
  nodes: Record<Part, Object3D>
}

export function createRig(): Rig {
  const node = (parent: Object3D, x = 0, y = 0, z = 0) => {
    const o = new Object3D()
    o.position.set(x, y, z)
    parent.add(o)
    return o
  }
  const root = new Object3D()
  const hips = node(root, 0, 0.27, 0)
  const legL = node(hips, 0.075, 0, 0)
  const legR = node(hips, -0.075, 0, 0)
  const spine = node(hips, 0, 0.02, 0)
  const torso = node(spine)
  const armL = node(spine, 0.19, 0.26, 0)
  const armR = node(spine, -0.19, 0.26, 0)
  const head = node(spine, 0, 0.33, 0)
  const helmet = node(head)
  const visor = node(head)
  const eyeL = node(head, 0.085, 0.235, 0.252)
  const eyeR = node(head, -0.085, 0.235, 0.252)
  const antenna = node(head)
  const tip = node(head)
  const marker = node(root, 0, 1.45, 0)
  const blob = node(root, 0, 0.012, 0)
  const cheeks = node(head)
  return { root, hips, spine, head, nodes: { legL, legR, torso, armL, armR, helmet, visor, eyeL, eyeR, antenna, tip, marker, blob, cheeks } }
}

export interface PoseInput {
  x: number
  /** Height of the feet: the floor the agent is on. */
  y: number
  z: number
  yaw: number
  pose: Pose
  seated: boolean
  /** Hip height when seated: chairs, sofas and beanbags differ. */
  seatHeight: number
  stride: number
  time: number
  /** Per-agent offset so the crowd does not move in lockstep. */
  phase: number
  busy: boolean
  still: boolean
}

/** Poses the rig for one agent. Returns whether its eyes are closed (blink) this frame. */
export function poseRig(rig: Rig, p: PoseInput): boolean {
  const { root, hips, spine, head, nodes } = rig
  const t = p.still ? 0 : p.time + p.phase
  root.position.set(p.x, p.y, p.z)
  root.rotation.set(0, p.yaw, 0)
  hips.position.y = p.seated ? p.seatHeight : 0.27
  hips.rotation.set(0, 0, 0)
  spine.rotation.set(0, 0, 0)
  spine.scale.set(1, 1, 1)
  head.rotation.set(0, 0, 0)
  nodes.legL.rotation.set(p.seated ? -1.4 : 0, 0, 0)
  nodes.legR.rotation.set(p.seated ? -1.4 : 0, 0, 0)
  nodes.armL.rotation.set(0, 0, 0.12)
  nodes.armR.rotation.set(0, 0, -0.12)

  // Breathing and a slow look around, whatever the pose.
  spine.scale.y = 1 + Math.sin(t * 2.2) * 0.012
  head.rotation.y = Math.sin(t * 0.35) * 0.25

  switch (p.pose) {
    case 'walk': {
      const s = p.stride * 5.2
      const swing = Math.sin(s)
      nodes.legL.rotation.x = swing * 0.65
      nodes.legR.rotation.x = -swing * 0.65
      nodes.armL.rotation.x = -swing * 0.5
      nodes.armR.rotation.x = swing * 0.5
      hips.position.y += Math.abs(Math.cos(s)) * 0.035
      spine.rotation.x = 0.08
      head.rotation.y = 0
      break
    }
    case 'type':
      nodes.armL.rotation.set(-1.15 + Math.sin(t * 15) * 0.07, 0, -0.25)
      nodes.armR.rotation.set(-1.15 + Math.sin(t * 15 + 1.7) * 0.07, 0, 0.25)
      head.rotation.set(0.22, Math.sin(t * 0.6) * 0.12, 0)
      break
    case 'wave':
      // Hand up towards you: it needs your approval.
      nodes.armL.rotation.set(0, 0, 2.55 + Math.sin(t * 8) * 0.35)
      head.rotation.set(-0.12, 0, Math.sin(t * 4) * 0.08)
      break
    case 'slump':
      spine.rotation.x = 0.3
      head.rotation.set(0.45, 0, 0.12)
      nodes.armL.rotation.set(0.15, 0, 0.05)
      nodes.armR.rotation.set(0.15, 0, -0.05)
      break
    case 'talk':
      head.rotation.set(Math.sin(t * 5.5) * 0.08, Math.sin(t * 0.9) * 0.15, 0)
      nodes.armL.rotation.set(-0.7 + Math.sin(t * 3.1) * 0.35, 0, 0.35 + Math.sin(t * 2.3) * 0.15)
      break
    case 'play':
      nodes.armL.rotation.set(-1.2 + Math.sin(t * 11) * 0.2, 0, -0.2)
      nodes.armR.rotation.set(-1.2 + Math.cos(t * 9) * 0.2, 0, 0.2)
      hips.position.y += Math.abs(Math.sin(t * 6)) * 0.02
      break
    case 'jog': {
      // Running on the spot (a treadmill): quick strides, bent arms, a bounce.
      const s = t * 9
      const swing = Math.sin(s)
      nodes.legL.rotation.x = swing * 0.8
      nodes.legR.rotation.x = -swing * 0.8
      nodes.armL.rotation.set(-0.9 - swing * 0.5, 0, 0.2)
      nodes.armR.rotation.set(-0.9 + swing * 0.5, 0, -0.2)
      hips.position.y += Math.abs(Math.cos(s)) * 0.05
      spine.rotation.x = 0.12
      head.rotation.y = 0
      break
    }
    case 'stretch': {
      // Yoga on a mat: arms up, a slow bend from side to side.
      const k = Math.sin(t * 0.9)
      nodes.armL.rotation.set(0, 0, 2.85 + k * 0.12)
      nodes.armR.rotation.set(0, 0, -2.85 + k * 0.12)
      spine.rotation.z = k * 0.28
      head.rotation.set(-0.1, 0, k * 0.15)
      nodes.legL.rotation.z = 0.12
      nodes.legR.rotation.z = -0.12
      break
    }
    case 'recline':
      // Lying back on a sun lounger, hands behind the head.
      spine.rotation.x = -0.95
      head.rotation.set(0.55, Math.sin(t * 0.3) * 0.2, 0)
      nodes.legL.rotation.x = -1.5
      nodes.legR.rotation.x = -1.5
      nodes.armL.rotation.set(-2.6, 0, 0.7)
      nodes.armR.rotation.set(-2.6, 0, -0.7)
      break
    case 'sit':
    case 'stand':
      break
  }

  // Marker over the head while busy: bobs and spins; hidden otherwise.
  nodes.marker.scale.setScalar(p.busy ? 1 : 0)
  nodes.marker.position.y = (p.seated ? p.seatHeight - 0.27 : 0) + 1.42 + Math.sin(t * 2.5) * 0.04
  nodes.marker.rotation.y = t * 1.6
  nodes.blob.scale.setScalar(p.seated ? 0.8 : 1)

  const blink = !p.still && (t * 0.27) % 1 < 0.035
  root.updateMatrixWorld(true)
  return blink
}
