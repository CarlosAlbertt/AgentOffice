import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  type MeshPhysicalMaterialParameters,
  MeshStandardMaterial,
  type MeshStandardMaterialParameters,
  type Object3D,
  PlaneGeometry,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TorusGeometry,
  Vector2,
} from 'three'
import { ICON_PATH, type Persona } from '../../domain/personas'
import { bakeStatic } from './bakeStatic'
import { FaceRenderer, type FaceState } from './faceRenderer'

/** A secondary-motion joint (antenna, ear) driven by a damped spring in the animator. */
export interface Spring {
  pivot: Group
  side: number
  base: number
  gain: number
  /** Bunny ears stand up when the mascot is alert. */
  isEar: boolean
}

export interface ChibiRig {
  root: Group
  body: Group
  spine: Group
  head: Group
  shoulder: { L: Group; R: Group }
  elbow: { L: Group; R: Group }
  springs: Spring[]
  windKey?: Group
  dish?: Group
  workProps: Group
  screenTexture: CanvasTexture
  face: FaceRenderer
  faceState: FaceState
  dispose: () => void
}

const HEAD_SCALE = [1.08, 0.9, 0.98] as const

/**
 * Builds one mecha chibi out of primitives. Imperative on purpose: ~80 meshes with hand-tuned
 * offsets read far better as a builder than as JSX, and the component only needs the joints.
 */
export function buildChibi(color: string, persona: Persona): ChibiRig {
  const geometries: BufferGeometry[] = []
  const materials: Material[] = []
  const textures: Texture[] = []
  const keepG = <T extends BufferGeometry>(g: T): T => (geometries.push(g), g)
  const keepM = <T extends Material>(m: T): T => (materials.push(m), m)

  const col = (c: string) => new Color(c)
  const mix = (a: string, b: string, k: number) => col(a).lerp(col(b), k)
  const phys = (c: string | Color, o: MeshPhysicalMaterialParameters = {}) =>
    keepM(new MeshPhysicalMaterial({ color: c, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12, ...o }))
  // Clearcoat costs a second specular lobe per pixel: it is kept for the helmet, where it shows.
  const std = (c: string | Color, o: MeshStandardMaterialParameters = {}) =>
    keepM(new MeshStandardMaterial({ color: c, roughness: 0.3, ...o }))
  const fabric = (c: string | Color) => keepM(new MeshStandardMaterial({ color: c, roughness: 0.85 }))
  const glow = (c: string) => keepM(new MeshBasicMaterial({ color: c, toneMapped: false }))
  const mesh = (geo: BufferGeometry, mat: Material, parent: Object3D, x = 0, y = 0, z = 0) => {
    const m = new Mesh(keepG(geo), mat)
    m.position.set(x, y, z)
    m.castShadow = true
    parent.add(m)
    return m
  }
  const group = (parent: Object3D, x = 0, y = 0, z = 0) => {
    const g = new Group()
    g.position.set(x, y, z)
    parent.add(g)
    return g
  }
  const capsule = (r: number, l: number) => new CapsuleGeometry(r, l, 8, 20)
  const sphere = (r: number, w = 32, h = 20) => new SphereGeometry(r, w, h)
  const canvasTexture = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    const g = cv.getContext('2d')
    if (g) draw(g)
    const t = new CanvasTexture(cv)
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 4
    textures.push(t)
    return t
  }

  const helmet = phys(color, { roughness: 0.2 })
  const shell = std('#f4f3f0')
  const graphite = std('#2a2c31', { metalness: 0.5, roughness: 0.35 })
  const hoodie = fabric('#f3f2ef')
  const hoodieDark = fabric('#dedcd6')
  const accent = std(color, { roughness: 0.3 })
  const sole = std('#fbfbfa', { roughness: 0.5 })
  const light = glow(persona.eye)
  const metal = std('#b9bec7', { metalness: 0.85, roughness: 0.25 })

  const root = new Group()
  const body = group(root)

  // Hips and legs.
  const hips = group(body, 0, 0.36, 0)
  mesh(sphere(0.14), graphite, hips).scale.set(1.05, 0.65, 0.85)
  for (const s of [-1, 1]) {
    const leg = group(hips, s * 0.075, -0.02, 0)
    mesh(capsule(0.062, 0.14), graphite, leg, 0, -0.14, 0)
    const shoe = mesh(capsule(0.085, 0.11), accent, leg, 0, -0.27, 0.04)
    shoe.rotation.x = Math.PI / 2
    shoe.scale.set(1.08, 1, 0.72)
    const so = mesh(capsule(0.088, 0.12), sole, leg, 0, -0.31, 0.045)
    so.rotation.x = Math.PI / 2
    so.scale.set(1.12, 1.02, 0.28)
  }

  // Hoodie torso.
  const spine = group(hips, 0, 0.03, 0)
  const profile = [[0.15, 0], [0.17, 0.05], [0.18, 0.14], [0.185, 0.22], [0.16, 0.29], [0.1, 0.32], [0.05, 0.33]].map(
    ([x, y]) => new Vector2(x, y),
  )
  mesh(new LatheGeometry(profile, 40), hoodie, spine).scale.z = 0.82
  const hem = mesh(new TorusGeometry(0.163, 0.026, 12, 40), hoodieDark, spine, 0, 0.03, 0)
  hem.rotation.x = Math.PI / 2
  hem.scale.set(1, 0.82, 1)
  mesh(new BoxGeometry(0.2, 0.075, 0.02), hoodieDark, spine, 0, 0.1, 0.148).rotation.x = -0.12
  for (const s of [-1, 1]) {
    mesh(new CylinderGeometry(0.006, 0.006, 0.07, 8), hoodieDark, spine, s * 0.035, 0.25, 0.148)
    mesh(sphere(0.012, 12, 8), accent, spine, s * 0.035, 0.212, 0.15)
  }
  const patchTexture = canvasTexture(128, 128, (g) => {
    g.fillStyle = color
    g.beginPath()
    g.arc(64, 64, 62, 0, Math.PI * 2)
    g.fill()
    g.translate(28, 28)
    g.scale(3, 3)
    g.strokeStyle = '#ffffff'
    g.lineWidth = 2.4
    g.lineCap = 'round'
    g.lineJoin = 'round'
    g.stroke(new Path2D(ICON_PATH[persona.icon]))
  })
  const patch = mesh(
    new CircleGeometry(0.042, 32),
    keepM(new MeshBasicMaterial({ map: patchTexture, toneMapped: false })),
    spine,
    0.075,
    0.205,
    0.152,
  )
  patch.rotation.y = 0.28
  mesh(new TorusGeometry(0.1, 0.045, 14, 36), hoodie, spine, 0, 0.31, -0.07).rotation.x = Math.PI / 2 - 0.45
  mesh(new CylinderGeometry(0.05, 0.05, 0.06, 16), graphite, spine, 0, 0.345, 0)

  // Arms: R is the mascot's right hand (screen left when it faces you).
  const shoulder = {} as ChibiRig['shoulder']
  const elbow = {} as ChibiRig['elbow']
  const hand = {} as { L: Group; R: Group }
  for (const [s, k] of [[-1, 'R'], [1, 'L']] as const) {
    const sh = group(spine, s * 0.2, 0.26, 0)
    shoulder[k] = sh
    mesh(sphere(0.068, 20, 14), hoodie, sh)
    mesh(capsule(0.06, 0.1), hoodie, sh, 0, -0.08, 0)
    const el = group(sh, 0, -0.17, 0)
    elbow[k] = el
    mesh(capsule(0.056, 0.06), hoodie, el, 0, -0.04, 0)
    mesh(new TorusGeometry(0.052, 0.014, 10, 28), hoodieDark, el, 0, -0.09, 0).rotation.x = Math.PI / 2
    const hd = group(el, 0, -0.15, 0)
    hand[k] = hd
    mesh(sphere(0.07, 24, 16), shell, hd).scale.set(1, 1.05, 0.9)
    mesh(sphere(0.028, 14, 10), shell, hd, -s * 0.045, 0.01, 0.03)
  }

  // Helmet with the visor screen.
  const head = group(spine, 0, 0.37, 0)
  mesh(sphere(0.3, 36, 24), helmet, head, 0, 0.24, 0).scale.set(...HEAD_SCALE)
  const face = new FaceRenderer(persona.eye)
  textures.push(face.texture)
  const screen = mesh(
    new SphereGeometry(0.302, 32, 16, Math.PI / 2 - 1, 2, 1.02, 1.04),
    keepM(new MeshBasicMaterial({ map: face.texture, toneMapped: false })),
    head,
    0,
    0.24,
    0,
  )
  screen.scale.set(...HEAD_SCALE)
  screen.castShadow = false
  const glass = mesh(
    new SphereGeometry(0.307, 32, 16, Math.PI / 2 - 1.04, 2.08, 1, 1.08),
    keepM(new MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.1, roughness: 0.04, envMapIntensity: 2 })),
    head,
    0,
    0.24,
    0,
  )
  glass.scale.set(...HEAD_SCALE)
  glass.castShadow = false

  const springs: Spring[] = []
  let dish: Group | undefined
  const ears = persona.ears

  if (ears === 'pods' || ears === 'headset') {
    const big = ears === 'headset'
    for (const s of [-1, 1]) {
      const pod = mesh(new CylinderGeometry(big ? 0.1 : 0.075, big ? 0.1 : 0.075, 0.075, 32), big ? accent : shell, head, s * 0.33, 0.24, 0)
      pod.rotation.z = Math.PI / 2
      const ring = mesh(new TorusGeometry(big ? 0.07 : 0.05, 0.009, 10, 32), light, head, s * 0.37, 0.24, 0)
      ring.rotation.y = Math.PI / 2
      ring.castShadow = false
    }
    if (big) {
      mesh(new TorusGeometry(0.34, 0.018, 10, 48, Math.PI), graphite, head, 0, 0.24, 0).scale.y = 0.95
      const mic = group(head, -0.34, 0.2, 0)
      mesh(capsule(0.008, 0.2), graphite, mic, 0, -0.02, 0.1).rotation.x = 1.25
      mesh(sphere(0.022, 14, 10), light, mic, 0, -0.06, 0.21)
    }
  }
  if (ears === 'antenna' || ears === 'antenna1') {
    const pair = ears === 'antenna'
    for (const s of pair ? [-1, 1] : [1]) {
      const pivot = group(head, s * (pair ? 0.12 : 0.06), 0.48, 0)
      const base = pair ? s * -0.25 : -0.15
      pivot.rotation.z = base
      mesh(new CylinderGeometry(0.011, 0.011, 0.17, 8), graphite, pivot, 0, 0.085, 0)
      mesh(sphere(0.036, 18, 12), light, pivot, 0, 0.18, 0)
      springs.push({ pivot, side: s, base, gain: 1, isEar: false })
    }
  }
  if (ears === 'bunny') {
    const inner = std(mix(color, '#ffffff', 0.35))
    for (const s of [-1, 1]) {
      const pivot = group(head, s * 0.12, 0.45, -0.03)
      const base = s === -1 ? 0.75 : -0.14 // one ear flops: the alert pose lifts it.
      pivot.rotation.z = base
      mesh(capsule(0.05, 0.2), shell, pivot, 0, 0.14, 0).scale.z = 0.7
      mesh(capsule(0.028, 0.16), inner, pivot, 0, 0.14, 0.03).scale.z = 0.4
      springs.push({ pivot, side: s, base, gain: 0.8, isEar: true })
    }
  }
  if (ears === 'cat') {
    const inner = std(mix(color, '#ffffff', 0.45))
    for (const s of [-1, 1]) {
      const pivot = group(head, s * 0.17, 0.44, 0)
      const base = -s * 0.35
      pivot.rotation.z = base
      mesh(new ConeGeometry(0.1, 0.16, 32), helmet, pivot, 0, 0.06, 0).scale.z = 0.6
      mesh(new ConeGeometry(0.06, 0.1, 24), inner, pivot, 0, 0.05, 0.03).scale.z = 0.35
      springs.push({ pivot, side: s, base, gain: 0.5, isEar: false })
    }
  }
  if (ears === 'dish') {
    mesh(new CylinderGeometry(0.07, 0.07, 0.07, 28), shell, head, 0.33, 0.24, 0).rotation.z = Math.PI / 2
    const mast = group(head, -0.34, 0.36, 0)
    mesh(new CylinderGeometry(0.01, 0.01, 0.14, 8), graphite, mast, 0, -0.04, 0)
    dish = group(mast, 0, 0.05, 0)
    const bowl = mesh(new SphereGeometry(0.08, 28, 12, 0, Math.PI * 2, 0, 1.05), std('#f4f3f0', { side: DoubleSide }), dish)
    bowl.rotation.x = Math.PI * 0.62
    mesh(sphere(0.018, 12, 8), light, dish, 0, 0.02, 0.04)
  }

  if (persona.hat === 'hardhat') {
    const yellow = std('#f2c200', { roughness: 0.25 })
    mesh(new SphereGeometry(0.31, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), yellow, head, 0, 0.33, 0).scale.set(1.1, 0.72, 1.03)
    mesh(new CylinderGeometry(0.345, 0.345, 0.022, 48), yellow, head, 0, 0.33, 0.035).scale.set(1.05, 1, 1.1)
    mesh(new BoxGeometry(0.05, 0.03, 0.46), yellow, head, 0, 0.545, 0)
  }
  if (persona.hat === 'beanie') {
    const wool = fabric(mix(color, '#000000', 0.3))
    mesh(new SphereGeometry(0.313, 40, 18, 0, Math.PI * 2, 0, 0.98), wool, head, 0, 0.24, 0).scale.set(...HEAD_SCALE)
    const cuff = mesh(new TorusGeometry(0.26, 0.03, 14, 48), wool, head, 0, 0.24 + 0.313 * Math.cos(0.98) * 0.9, 0)
    cuff.rotation.x = Math.PI / 2
    cuff.scale.set(1.08, 0.98, 1)
    mesh(sphere(0.05, 20, 14), fabric('#f6f4ef'), head, 0, 0.56, 0)
  }

  // Hand props.
  const rh = hand.R
  const lh = hand.L
  let windKey: Group | undefined
  switch (persona.prop) {
    case 'baton': {
      const b = group(rh, 0, -0.02, 0.03)
      b.rotation.x = -1.1
      mesh(new CylinderGeometry(0.006, 0.009, 0.3, 10), std('#ffffff'), b, 0, 0.15, 0)
      mesh(new CylinderGeometry(0.017, 0.015, 0.06, 14), graphite, b)
      break
    }
    case 'lens': {
      const g = group(rh, 0, -0.03, 0.04)
      g.rotation.x = -0.5
      mesh(new CylinderGeometry(0.013, 0.016, 0.14, 12), accent, g, 0, -0.02, 0)
      mesh(new TorusGeometry(0.062, 0.011, 10, 36), graphite, g, 0, 0.11, 0)
      mesh(
        new CircleGeometry(0.056, 30),
        keepM(new MeshStandardMaterial({ color: '#cfeaff', transparent: true, opacity: 0.45, roughness: 0 })),
        g,
        0,
        0.11,
        0,
      )
      break
    }
    case 'wrench': {
      const g = group(rh, 0, -0.02, 0.03)
      g.rotation.x = -1
      mesh(new BoxGeometry(0.032, 0.2, 0.016), metal, g, 0, 0.08, 0)
      mesh(new TorusGeometry(0.04, 0.014, 10, 24, Math.PI * 1.45), metal, g, 0, 0.2, 0).rotation.z = Math.PI * 0.78
      break
    }
    case 'clipboard': {
      const g = group(lh, 0.02, 0.02, 0.06)
      g.rotation.set(-0.35, -0.4, 0.1)
      mesh(new BoxGeometry(0.17, 0.23, 0.012), std('#a8743f', { roughness: 0.5 }), g)
      const sheet = canvasTexture(150, 190, (c) => {
        c.fillStyle = '#fff'
        c.fillRect(0, 0, 150, 190)
        c.strokeStyle = color
        c.lineWidth = 7
        c.lineCap = 'round'
        for (let k = 0; k < 4; k++) {
          const y = 34 + k * 40
          c.beginPath()
          c.moveTo(16, y)
          c.lineTo(26, y + 9)
          c.lineTo(40, y - 8)
          c.stroke()
          c.fillStyle = '#c9ccd2'
          c.fillRect(54, y - 3, 78, 7)
        }
      })
      mesh(new PlaneGeometry(0.15, 0.19), keepM(new MeshBasicMaterial({ map: sheet })), g, 0, -0.008, 0.007)
      mesh(new BoxGeometry(0.06, 0.025, 0.02), metal, g, 0, 0.11, 0.01)
      break
    }
    case 'envelope': {
      const g = group(rh, 0, -0.02, 0.05)
      g.rotation.set(-0.4, 0.3, 0)
      mesh(new BoxGeometry(0.2, 0.13, 0.012), keepM(new MeshStandardMaterial({ color: '#fbfaf7', roughness: 0.6 })), g)
      const flap = canvasTexture(200, 130, (c) => {
        c.fillStyle = '#fbfaf7'
        c.fillRect(0, 0, 200, 130)
        c.strokeStyle = '#c9c6be'
        c.lineWidth = 4
        c.beginPath()
        c.moveTo(4, 6)
        c.lineTo(100, 70)
        c.lineTo(196, 6)
        c.stroke()
        c.fillStyle = color
        c.beginPath()
        c.arc(100, 70, 16, 0, Math.PI * 2)
        c.fill()
      })
      mesh(new PlaneGeometry(0.2, 0.13), keepM(new MeshBasicMaterial({ map: flap, toneMapped: false })), g, 0, 0, 0.007)
      break
    }
    case 'pencil': {
      const g = group(rh, 0, -0.02, 0.03)
      g.rotation.x = -1.25
      mesh(new CylinderGeometry(0.017, 0.017, 0.2, 6), std('#f5c518'), g, 0, 0.08, 0)
      mesh(new ConeGeometry(0.017, 0.05, 6), std('#e8c79a', { roughness: 0.7 }), g, 0, 0.205, 0)
      mesh(new ConeGeometry(0.006, 0.018, 8), graphite, g, 0, 0.222, 0)
      mesh(new CylinderGeometry(0.018, 0.018, 0.03, 12), std('#f08aa0'), g, 0, -0.035, 0)
      break
    }
    case 'key': {
      windKey = group(spine, 0, 0.18, -0.155)
      const gold = std('#d6a93a', { metalness: 0.8, roughness: 0.25 })
      mesh(new CylinderGeometry(0.014, 0.014, 0.09, 12), gold, windKey, 0, 0, -0.03).rotation.x = Math.PI / 2
      for (const s of [-1, 1]) mesh(new TorusGeometry(0.045, 0.013, 10, 28), gold, windKey, s * 0.05, 0, -0.08)
      break
    }
    case 'none':
      break
  }

  // Holographic desk that appears while working: a scrolling "code" screen and a keyboard.
  const workProps = group(root)
  workProps.visible = false
  const screenTexture = canvasTexture(256, 512, (c) => {
    c.fillStyle = mix(color, '#000000', 0.55).getStyle()
    c.fillRect(0, 0, 256, 512)
    c.fillStyle = '#ffffff'
    for (let k = 0; k < 24; k++) {
      c.globalAlpha = 0.25 + (k % 3) * 0.25
      c.fillRect(18 + (k % 4) * 10, 12 + k * 21, 60 + ((k * 47) % 150), 8)
    }
  })
  screenTexture.wrapT = RepeatWrapping
  screenTexture.repeat.set(1, 0.5)
  const panel = mesh(
    new PlaneGeometry(0.42, 0.25),
    keepM(new MeshBasicMaterial({ map: screenTexture, transparent: true, opacity: 0.9, side: DoubleSide, toneMapped: false })),
    workProps,
    0,
    0.62,
    0.5,
  )
  panel.rotation.x = -0.2
  panel.castShadow = false
  const keyboard = mesh(
    new PlaneGeometry(0.36, 0.12),
    keepM(new MeshBasicMaterial({ color: persona.eye, transparent: true, opacity: 0.5, side: DoubleSide, toneMapped: false })),
    workProps,
    0,
    0.5,
    0.32,
  )
  keyboard.rotation.x = -Math.PI / 2 + 0.25
  keyboard.castShadow = false

  // Only these nodes move; everything else is merged into them (≈80 meshes → ≈25 draw calls).
  const joints = new Set<Object3D>([root, body, spine, head, shoulder.L, shoulder.R, elbow.L, elbow.R, workProps])
  for (const s of springs) joints.add(s.pivot)
  if (windKey) joints.add(windKey)
  if (dish) joints.add(dish)
  geometries.push(...bakeStatic(root, joints))

  const faceState: FaceState = {
    eyes: persona.eyes,
    mouth: persona.mouth,
    extra: '',
    blush: false,
    lookX: 0,
    lookY: 0,
    open: 1,
    time: 0,
  }

  return {
    root,
    body,
    spine,
    head,
    shoulder,
    elbow,
    springs,
    windKey,
    dish,
    workProps,
    screenTexture,
    face,
    faceState,
    dispose: () => {
      geometries.forEach((g) => g.dispose())
      materials.forEach((m) => m.dispose())
      textures.forEach((t) => t.dispose())
    },
  }
}
