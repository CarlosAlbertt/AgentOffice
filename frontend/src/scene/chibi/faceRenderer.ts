import { CanvasTexture, SRGBColorSpace } from 'three'
import type { EyeShape, MouthShape } from '../../domain/personas'

export type FaceExtra = '' | '?' | 'note' | 'check' | 'dots' | 'sweat'

/** Everything the visor shows in one frame. Mutated in place by the animation loop. */
export interface FaceState {
  eyes: EyeShape
  mouth: MouthShape
  extra: FaceExtra
  blush: boolean
  /** Gaze, -1..1 on each axis. */
  lookX: number
  lookY: number
  /** Eyelid, 0 closed .. 1 open. */
  open: number
  time: number
}

export const FACE_WIDTH = 512
export const FACE_HEIGHT = 288
const TAU = Math.PI * 2

// Expressions that move on their own (pulsing heart, spinning star, talking mouth...).
const ANIMATED_EYES = new Set(['heart', 'star', 'dizzy'])
const ANIMATED_MOUTHS = new Set(['wavy', 'talk'])
const FACE_FPS = 15

/**
 * A fingerprint of what the visor would show. Equal keys mean an identical picture, so the canvas
 * (and the texture upload to the GPU) can be skipped. Gaze is quantised to 1/20 of its range and
 * self-animated expressions tick at 15 fps, which reads smooth on a small screen.
 */
export function faceKey(f: FaceState): string {
  const animated = ANIMATED_EYES.has(f.eyes) || ANIMATED_MOUTHS.has(f.mouth) || (f.extra !== '' && f.extra !== 'check')
  const tick = animated ? Math.floor(f.time * FACE_FPS) : 0
  return `${f.eyes}|${f.mouth}|${f.extra}|${f.blush ? 1 : 0}|${Math.round(f.lookX * 20)}|${Math.round(f.lookY * 20)}|${f.open > 0.5 ? 1 : 0}|${tick}`
}

/**
 * The visor is a 2D canvas mapped onto a slice of the helmet sphere. Drawing faces in 2D keeps
 * expressions cheap to author and lets the glow be a plain canvas shadow instead of post-processing.
 */
export class FaceRenderer {
  readonly texture: CanvasTexture
  private readonly g: CanvasRenderingContext2D
  private readonly color: string
  private lastKey = ''

  constructor(color: string) {
    this.color = color
    const canvas = document.createElement('canvas')
    canvas.width = FACE_WIDTH
    canvas.height = FACE_HEIGHT
    const g = canvas.getContext('2d')
    if (!g) throw new Error('2D canvas is not available')
    this.g = g
    this.texture = new CanvasTexture(canvas)
    this.texture.colorSpace = SRGBColorSpace
    this.texture.anisotropy = 8
  }

  /** Repaints the visor only if the picture changed. Returns whether it did. */
  draw(f: FaceState): boolean {
    const key = faceKey(f)
    if (key === this.lastKey) return false
    this.lastKey = key
    const g = this.g
    const W = FACE_WIDTH
    const H = FACE_HEIGHT
    const c = this.color
    const t = f.time

    g.shadowBlur = 0
    g.globalAlpha = 1
    g.fillStyle = '#0b0d12'
    g.fillRect(0, 0, W, H)
    // Scanlines.
    g.globalAlpha = 0.05
    g.fillStyle = '#ffffff'
    for (let y = 0; y < H; y += 6) g.fillRect(0, y, W, 2)
    g.globalAlpha = 1

    const cx = W / 2 + f.lookX * 30
    const ey = 128 + f.lookY * 16
    g.shadowColor = c
    g.shadowBlur = 24
    g.fillStyle = c
    g.strokeStyle = c
    g.lineCap = 'round'
    g.lineJoin = 'round'

    for (const s of [-1, 1]) this.eye(f, cx + s * 94, ey, s)
    this.mouth(f, W / 2 + f.lookX * 18, 214 + f.lookY * 10)

    g.shadowBlur = 0
    if (f.blush) {
      g.fillStyle = 'rgba(255,110,160,.5)'
      for (const s of [-1, 1]) {
        g.beginPath()
        g.ellipse(W / 2 + f.lookX * 24 + s * 158, 196 + f.lookY * 10, 32, 15, 0, 0, TAU)
        g.fill()
      }
    }
    this.extra(f, W, t)

    // Glass highlight.
    g.shadowBlur = 0
    g.globalAlpha = 0.13
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.ellipse(150, 34, 170, 24, -0.08, 0, TAU)
    g.fill()
    g.globalAlpha = 1
    this.texture.needsUpdate = true
    return true
  }

  dispose(): void {
    this.texture.dispose()
  }

  private eye(f: FaceState, x: number, y: number, s: number): void {
    const g = this.g
    const t = f.time
    switch (f.eyes) {
      case 'round':
      case 'wide': {
        const r = f.eyes === 'wide' ? 44 : 36
        g.save()
        g.translate(x, y)
        g.scale(1, Math.max(0.08, f.open))
        g.beginPath()
        g.arc(0, 0, r, 0, TAU)
        g.fill()
        g.restore()
        if (f.open > 0.5) {
          g.save()
          g.shadowBlur = 0
          g.fillStyle = '#ffffff'
          g.globalAlpha = 0.9
          g.beginPath()
          g.arc(x + r * 0.3, y - r * 0.35, r * 0.26, 0, TAU)
          g.fill()
          g.beginPath()
          g.arc(x - r * 0.25, y + r * 0.3, r * 0.12, 0, TAU)
          g.fill()
          g.restore()
        }
        break
      }
      case 'happy':
        g.lineWidth = 17
        g.beginPath()
        g.arc(x, y + 18, 30, Math.PI * 1.15, Math.PI * 1.85)
        g.stroke()
        break
      case 'focus':
        g.save()
        g.translate(x, y)
        g.scale(1, Math.max(0.08, f.open))
        g.beginPath()
        g.moveTo(-36, -8)
        g.lineTo(36, -8)
        g.arc(0, -8, 36, 0, Math.PI)
        g.fill()
        g.restore()
        g.lineWidth = 11
        g.beginPath()
        g.moveTo(x - s * 30, y - 30)
        g.lineTo(x + s * 32, y - 46)
        g.stroke()
        break
      case 'heart':
        heart(g, x, y, 36 * (1 + Math.sin(t * 10) * 0.08))
        break
      case 'star':
        g.save()
        g.translate(x, y)
        g.rotate(t * 2 * s)
        star(g, 0, 0, 44)
        g.restore()
        break
      case 'x':
        g.lineWidth = 15
        g.beginPath()
        g.moveTo(x - 26, y - 26)
        g.lineTo(x + 26, y + 26)
        g.moveTo(x + 26, y - 26)
        g.lineTo(x - 26, y + 26)
        g.stroke()
        break
      case 'dizzy':
        g.lineWidth = 9
        g.beginPath()
        for (let a = 0; a < 12.5; a += 0.2) {
          const r = a * 3.2
          g.lineTo(x + Math.cos(a * s + t * 6) * r, y + Math.sin(a * s + t * 6) * r)
        }
        g.stroke()
        break
    }
  }

  private mouth(f: FaceState, mx: number, my: number): void {
    const g = this.g
    const t = f.time
    switch (f.mouth) {
      case 'smile':
        g.lineWidth = 11
        g.beginPath()
        g.arc(mx, my - 22, 26, 0.22 * Math.PI, 0.78 * Math.PI)
        g.stroke()
        break
      case 'grin':
        g.beginPath()
        g.moveTo(mx - 32, my - 10)
        g.quadraticCurveTo(mx, my + 42, mx + 32, my - 10)
        g.closePath()
        g.fill()
        break
      case 'o':
        g.lineWidth = 9
        g.beginPath()
        g.arc(mx, my, 13, 0, TAU)
        g.stroke()
        break
      case 'flat':
        g.lineWidth = 10
        g.beginPath()
        g.moveTo(mx - 20, my)
        g.lineTo(mx + 20, my)
        g.stroke()
        break
      case 'wavy':
        g.lineWidth = 9
        g.beginPath()
        for (let k = -30; k <= 30; k += 3) g.lineTo(mx + k, my + Math.sin(k * 0.25 + t * 8) * 6)
        g.stroke()
        break
      case 'talk':
        g.beginPath()
        g.ellipse(mx, my, 20, 5 + Math.abs(Math.sin(t * 13)) * 14, 0, 0, TAU)
        g.fill()
        break
      case 'cat':
        g.lineWidth = 9
        g.beginPath()
        g.arc(mx - 12, my - 4, 12, 0.1 * Math.PI, 0.9 * Math.PI)
        g.moveTo(mx + 24, my - 4)
        g.arc(mx + 12, my - 4, 12, 0.1 * Math.PI, 0.9 * Math.PI)
        g.stroke()
        break
    }
  }

  private extra(f: FaceState, W: number, t: number): void {
    if (!f.extra) return
    const g = this.g
    const c = this.color
    g.shadowColor = c
    g.shadowBlur = 18
    g.fillStyle = c
    g.strokeStyle = c
    g.font = '700 60px system-ui, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    const bob = Math.sin(t * 4) * 6
    switch (f.extra) {
      case '?':
        g.fillText('?', W - 74, 64 + bob)
        break
      case 'note':
        g.fillText('♪', W - 76, 62 + bob)
        break
      case 'check':
        g.lineWidth = 11
        g.beginPath()
        g.moveTo(W - 104, 66)
        g.lineTo(W - 84, 86)
        g.lineTo(W - 50, 46)
        g.stroke()
        break
      case 'dots':
        for (let k = 0; k < 3; k++) {
          g.globalAlpha = Math.floor(t * 4) % 3 === k ? 1 : 0.35
          g.beginPath()
          g.arc(W - 110 + k * 26, 62, 9, 0, TAU)
          g.fill()
        }
        g.globalAlpha = 1
        break
      case 'sweat': {
        g.shadowBlur = 0
        g.fillStyle = '#7cc7ff'
        const y = 48 + ((t * 40) % 30)
        g.beginPath()
        g.moveTo(W - 70, y - 24)
        g.quadraticCurveTo(W - 50, y, W - 70, y + 12)
        g.quadraticCurveTo(W - 90, y, W - 70, y - 24)
        g.fill()
        break
      }
    }
  }
}

function heart(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath()
  g.moveTo(x, y + r * 0.9)
  g.bezierCurveTo(x - r * 1.6, y - r * 0.1, x - r * 0.7, y - r * 1.3, x, y - r * 0.45)
  g.bezierCurveTo(x + r * 0.7, y - r * 1.3, x + r * 1.6, y - r * 0.1, x, y + r * 0.9)
  g.fill()
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath()
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5
    const rr = k % 2 ? r * 0.45 : r
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
  g.closePath()
  g.fill()
}
