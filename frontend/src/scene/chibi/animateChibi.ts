import { MathUtils } from 'three'
import type { Persona } from '../../domain/personas'
import type { Mood } from '../../domain/status'
import type { ChibiRig } from './buildChibi'

interface Pose {
  armLx: number
  armLz: number
  armRx: number
  armRz: number
  elbowL: number
  elbowR: number
  headX: number
  headY: number
  headZ: number
  spineX: number
}

const QUIRK_SECONDS = 2.4
const REACTION_SECONDS = 1.9

/** Parabolic hop with squash on landing: [height, squash]. */
function hop(p: number, height: number): [number, number] {
  if (p < 0) return [0, 0]
  if (p < 1) return [4 * height * p * (1 - p), 0.09 * Math.sin(p * Math.PI)]
  if (p < 1.3) return [0, -0.13 * Math.sin(((p - 1) / 0.3) * Math.PI)]
  return [0, 0]
}

export interface FrameInput {
  dt: number
  time: number
  mood: Mood
  /** Where the user's pointer is relative to this mascot's head, -1..1, or null when idle. */
  gaze: { x: number; y: number } | null
  /** Repaint the visor this frame (faces are throttled to every other frame when not focused). */
  drawFace: boolean
  reducedMotion: boolean
}

/**
 * Per-mascot animation state machine. Everything is procedural: a target pose per mood, damped
 * towards each frame, plus springs for antennas and ears so motion has follow-through.
 */
export class ChibiAnimator {
  private readonly phase: number
  private readonly dizzy: boolean
  private readonly current: Partial<Pose> = {}
  private look = { x: 0, y: 0 }
  private lookTarget = { x: 0, y: 0 }
  private nextLook = 0
  private nextBlink: number
  private blinkAt = -9
  private nextQuirk: number
  private quirkAt = -9
  private reactedAt = -9
  private reaction = 0
  private yawSpring = { a: 0, v: 0 }
  private bobSpring = { a: 0, v: 0 }
  private prevYaw = 0
  private prevBob = 0
  private droop = 0
  /** True while the mascot is mid-reaction to a click: the bubble hides meanwhile. */
  reacting = false

  private readonly rig: ChibiRig
  private readonly persona: Persona
  private readonly baseYaw: number

  constructor(rig: ChibiRig, persona: Persona, index: number, baseYaw: number) {
    this.rig = rig
    this.persona = persona
    this.baseYaw = baseYaw
    this.phase = index * 1.37
    this.dizzy = index % 2 === 1
    this.nextBlink = 1 + Math.random() * 3
    this.nextQuirk = 2 + index * 0.9
  }

  /** Clicked: cycle through heart eyes, a happy spin and a wave. */
  poke(time: number): void {
    this.reactedAt = time
    this.reaction = (this.reaction + 1) % 3
  }

  update({ dt, time: t, mood, gaze, drawFace, reducedMotion }: FrameInput): void {
    const rig = this.rig
    const p = this.persona
    const m = reducedMotion ? 0 : 1
    const sinceReaction = t - this.reactedAt
    this.reacting = sinceReaction < REACTION_SECONDS
    const state: Mood | 'react' = this.reacting ? 'react' : mood

    const pose: Pose = {
      armLx: 0, armLz: 0.28, armRx: 0, armRz: -0.28, elbowL: -0.25, elbowR: -0.25,
      headX: 0, headY: 0, headZ: 0, spineX: (5 - p.formality) * 0.028,
    }
    const face = rig.faceState
    face.eyes = p.eyes
    face.mouth = p.mouth
    face.blush = p.eyes === 'happy'
    face.extra = ''
    face.time = t

    let bob = m * Math.sin(t * (1.4 + p.energy * 0.4) + this.phase) * 0.005 * p.energy
    let squash = 0
    let spin = 0

    // Gaze: follow the pointer while it moves, otherwise glance around as curious as the persona is.
    if (gaze) {
      this.lookTarget.x = MathUtils.clamp(gaze.x * 1.6, -1, 1)
      this.lookTarget.y = MathUtils.clamp(gaze.y * 1.6, -1, 1)
    } else if (t > this.nextLook) {
      this.nextLook = t + 1 + Math.random() * (3.5 - p.curiosity * 0.4)
      this.lookTarget.x = (Math.random() * 2 - 1) * (0.3 + p.curiosity * 0.14)
      this.lookTarget.y = (Math.random() - 0.5) * 0.8
    }
    const follow = Math.min(1, dt * (gaze ? 10 : 7))
    this.look.x += (this.lookTarget.x - this.look.x) * follow
    this.look.y += (this.lookTarget.y - this.look.y) * follow
    pose.headY = this.look.x * 0.5
    pose.headX = -this.look.y * 0.22
    pose.headZ = m * Math.sin(t * 0.6 + this.phase) * 0.012 * p.curiosity
    pose.armLz += m * Math.sin(t * 1.3 + this.phase) * 0.04
    pose.armRz -= m * Math.sin(t * 1.3 + this.phase + 1) * 0.04

    const sinceQuirk = t - this.quirkAt
    const quirking = state === 'free' && sinceQuirk < QUIRK_SECONDS

    switch (state) {
      case 'free': {
        if (t > this.nextQuirk && m) {
          this.quirkAt = t
          this.nextQuirk = t + QUIRK_SECONDS + 2 + Math.random() * (9 - p.energy * 1.2)
        }
        if (!quirking) break
        switch (p.quirk) {
          case 'conduct':
            Object.assign(pose, { armRx: -1.05 + Math.sin(t * 7) * 0.45, armRz: -0.35 + Math.cos(t * 7) * 0.2, elbowR: -0.6, headZ: Math.sin(t * 3.5) * 0.1 })
            Object.assign(face, { eyes: 'happy', mouth: 'smile', extra: 'note' })
            break
          case 'peek':
            Object.assign(pose, { spineX: 0.3, headX: -0.08, armRx: -1.3, elbowR: -1.05, armRz: -0.12 })
            Object.assign(face, { eyes: 'wide', mouth: 'o', extra: '?' })
            break
          case 'tap':
            Object.assign(pose, { armRx: -0.7 + Math.max(0, Math.sin(t * 9)) * 0.35, elbowR: -1, armLx: -0.55, elbowL: -1, armLz: 0.12, armRz: -0.1 })
            Object.assign(face, { eyes: 'focus', mouth: 'flat' })
            break
          case 'check':
            Object.assign(pose, { armLx: -0.95, elbowL: -1.05, armLz: 0.12, headX: 0.32 + Math.max(0, Math.sin(sinceQuirk * 7)) * 0.15, headY: 0.3 })
            Object.assign(face, { eyes: 'focus', mouth: 'smile', extra: sinceQuirk > 1.1 ? 'check' : '' })
            break
          case 'wave':
            Object.assign(pose, { armRz: -2.5 + Math.sin(t * 9) * 0.3, elbowR: -0.25, headZ: 0.12 })
            Object.assign(face, { eyes: 'happy', mouth: 'grin', blush: true })
            break
          case 'chat':
            Object.assign(pose, { armLx: -0.5 + Math.sin(t * 5) * 0.2, elbowL: -0.7, armLz: 0.35, headZ: Math.sin(t * 4) * 0.08 })
            Object.assign(face, { mouth: 'talk', extra: 'dots' })
            break
          case 'write':
            Object.assign(pose, { armRx: -1.05 + Math.sin(t * 10) * 0.08, armRz: -0.25 + Math.cos(t * 10) * 0.14, elbowR: -0.9, headX: 0.15, headY: -0.2 })
            Object.assign(face, { eyes: 'happy', mouth: 'cat' })
            break
          case 'bounce': {
            const [h, s] = hop((sinceQuirk * 2.2) % 1, 0.08)
            bob += h
            squash += s
            Object.assign(pose, { armLz: 0.6 + Math.sin(t * 14) * 0.2, armRz: -0.6 - Math.sin(t * 14) * 0.2 })
            Object.assign(face, { eyes: 'happy', mouth: 'grin', extra: 'note' })
            break
          }
        }
        break
      }
      case 'work': {
        const speed = 10 + p.energy * 2
        Object.assign(pose, {
          armLx: -0.62, armRx: -0.62, armLz: 0.22, armRz: -0.22, headX: 0.2,
          elbowL: -1.05 + m * Math.sin(t * speed) * 0.09,
          elbowR: -1.05 + m * Math.sin(t * speed + 1.7) * 0.09,
          headY: m * Math.sin(t * 0.8 + this.phase) * 0.08,
        })
        face.eyes = 'focus'
        face.mouth = Math.sin(t * 0.5 + this.phase) > 0.7 ? 'smile' : 'flat'
        rig.screenTexture.offset.y = (t * (0.05 + p.energy * 0.015)) % 1
        break
      }
      case 'wait': {
        Object.assign(pose, { armRz: -2.6 + m * Math.sin(t * 6) * 0.2, elbowR: -0.3, headZ: 0.15, headY: 0.12 })
        Object.assign(face, { eyes: 'wide', mouth: 'o', extra: '?' })
        if (p.energy >= 4 && m) {
          const [h, s] = hop((t * 1.6 + this.phase) % 1.4, 0.05)
          bob += h
          squash += s
        }
        break
      }
      case 'error': {
        Object.assign(pose, { spineX: 0.32, headX: 0.42, headY: m * Math.sin(t * 14) * 0.05, armLz: 0.08, armRz: -0.08, elbowL: -0.1, elbowR: -0.1 })
        Object.assign(face, { eyes: this.dizzy ? 'dizzy' : 'x', mouth: 'wavy', extra: 'sweat' })
        break
      }
      case 'react': {
        if (this.reaction === 0) {
          const [h, s] = hop(sinceReaction / 0.62, 0.3)
          bob += h
          squash += s
          Object.assign(pose, { armLz: 2.3, armRz: -2.3 })
          Object.assign(face, { eyes: 'heart', mouth: 'grin', blush: true })
        } else if (this.reaction === 1) {
          const k = Math.min(1, sinceReaction / 0.9)
          spin = (1 - (1 - k) ** 3) * Math.PI * 2 * m
          const [h, s] = hop(sinceReaction / 0.5, 0.1)
          bob += h
          squash += s
          Object.assign(face, { eyes: 'star', mouth: 'grin' })
        } else {
          Object.assign(pose, { armRz: -2.5 + Math.sin(t * 10) * 0.3, elbowR: -0.25, headZ: 0.15 })
          Object.assign(face, { eyes: 'happy', mouth: 'grin', blush: true, extra: 'note' })
        }
        break
      }
    }

    // Blink.
    if (t > this.nextBlink) {
      this.blinkAt = t
      this.nextBlink = t + 1.8 + Math.random() * 3.5
    }
    face.open = m && t - this.blinkAt < 0.13 ? 0.1 : 1
    face.lookX = MathUtils.clamp(this.look.x * 1.2, -1, 1)
    face.lookY = MathUtils.clamp(-this.look.y * 1.1, -1, 1)

    // Ease every joint towards its target so mood changes blend instead of snapping.
    const c = this.current
    const ease = Math.min(1, dt * 7)
    for (const key of Object.keys(pose) as (keyof Pose)[]) {
      const prev = c[key]
      c[key] = prev === undefined ? pose[key] : prev + (pose[key] - prev) * ease
    }
    const cur = c as Pose
    rig.shoulder.L.rotation.set(cur.armLx, 0, cur.armLz)
    rig.shoulder.R.rotation.set(cur.armRx, 0, cur.armRz)
    rig.elbow.L.rotation.x = cur.elbowL
    rig.elbow.R.rotation.x = cur.elbowR
    rig.head.rotation.set(cur.headX, cur.headY, cur.headZ)
    rig.spine.rotation.x = cur.spineX
    rig.body.position.y = bob
    rig.body.scale.set(1 - squash * 0.5, 1 + squash, 1 - squash * 0.5)
    rig.root.rotation.y = this.baseYaw + spin

    // Springs: antennas lag behind head turns and hops.
    const yawVelocity = (cur.headY + spin - this.prevYaw) / dt
    const bobVelocity = (bob - this.prevBob) / dt
    this.prevYaw = cur.headY + spin
    this.prevBob = bob
    this.yawSpring.v += (-80 * this.yawSpring.a - 6 * this.yawSpring.v - yawVelocity * 2.2) * dt
    this.yawSpring.a += this.yawSpring.v * dt
    this.bobSpring.v += (-80 * this.bobSpring.a - 6 * this.bobSpring.v - bobVelocity * 18) * dt
    this.bobSpring.a += this.bobSpring.v * dt
    this.droop += ((state === 'error' ? 1 : 0) - this.droop) * ease
    const alert = state === 'wait' || (p.quirk === 'check' && quirking) ? 1 : 0
    for (const s of rig.springs) {
      const base = s.isEar && s.side === -1 ? s.base * (1 - alert * 0.85) : s.base
      s.pivot.rotation.z = base + (this.yawSpring.a * 0.7 + s.side * this.bobSpring.a) * s.gain + s.side * this.droop * 0.6
      s.pivot.rotation.x = s.isEar ? Math.sin(t * 1.7 + this.phase) * 0.05 * m : 0
    }
    if (rig.windKey) rig.windKey.rotation.z += dt * (state === 'error' ? 0 : 2 + p.energy * 0.8) * (m || 0.2)
    if (rig.dish) rig.dish.rotation.y += dt * (p.quirk === 'chat' && quirking ? 5 : 0.8) * (m || 0.2)
    rig.workProps.visible = state === 'work'

    if (drawFace) rig.face.draw(face)
  }
}
