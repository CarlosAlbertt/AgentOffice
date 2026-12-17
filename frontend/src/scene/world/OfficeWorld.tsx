import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  type DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  type HemisphereLight,
  LightProbe,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  type PointLight,
  type Scene,
  Object3D,
  Points,
  PointsMaterial,
  ShaderMaterial,
  Vector3,
} from 'three'
import type { Building } from '../../domain/building'
import { type DepartmentLook, buildBuilding, directoryOf, floorLabels } from './buildBuilding'
import type { WorldMaterials } from './kit'
import { createDaylight, daylightFor } from './daylight'
import { shownDate, useDayTime } from './dayTime'
import { madridTime, sunPosition } from './sun'
import { decorTexture } from './decorTexture'
import { atlasTexture, floorTexture, glowTexture, raysTexture, skylineTexture } from './textures'

const SKY_VERTEX = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`

const SKY_FRAGMENT = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uSunGlow;
uniform vec2 uSun;
uniform vec2 uMoon;
uniform float uMoonVis;
uniform float uStars;
uniform float uTime;
uniform float uHorizonY;
uniform float uScale;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform vec3 uRidgeFar;
uniform vec3 uRidgeNear;
varying vec3 vWorld;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

// Height of a mountain range above the horizon, in sky units: a few sines make soft sierras.
float ridge(float x, float seed) {
  return 0.9 + 0.55 * sin(x * 0.11 + seed) + 0.3 * sin(x * 0.27 + seed * 2.3) + 0.12 * sin(x * 0.71 + seed * 5.1);
}

void main() {
  float S = uScale;
  float t = clamp((vWorld.y - uHorizonY) / (3.5 * S), 0.0, 1.0);
  vec3 col = mix(uHorizon, uTop, sqrt(t));

  float ds = distance(vWorld.xy, uSun);
  col += uSunGlow * (exp(-ds * 0.45 / S) * 0.55 + smoothstep(0.75 * S, 0.6 * S, ds) * 1.4);

  vec2 g = vWorld.xy * 2.5 / S;
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float h = hash(cell);
  vec2 offset = vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5;
  float star = step(0.9, h) * smoothstep(0.09, 0.0, length(f - offset * 0.7));
  star *= 0.65 + 0.35 * sin(uTime * 1.5 + h * 60.0);
  col += vec3(star) * uStars * smoothstep(uHorizonY + 0.5 * S, uHorizonY + 2.5 * S, vWorld.y);

  float dm = distance(vWorld.xy, uMoon);
  col = mix(col, vec3(0.96, 0.95, 0.88), smoothstep(0.42 * S, 0.38 * S, dm) * uMoonVis);
  col += vec3(0.55, 0.62, 0.85) * exp(-dm * 1.2 / S) * 0.25 * uMoonVis;

  // Clouds: soft cumulus drifting east, brighter where they are thick, in a band above the horizon.
  float alt = (vWorld.y - uHorizonY) / S;
  vec2 q = vec2(vWorld.x / (S * 7.0) + uTime * 0.006, alt / 2.2);
  float density = fbm(q * vec2(1.0, 2.4)) * smoothstep(1.6, 3.2, alt) * smoothstep(11.0, 6.5, alt);
  float cloud = smoothstep(0.34, 0.46, density);
  float core = smoothstep(0.4, 0.62, density);
  col = mix(col, mix(uCloudShade, uCloudLit, core), cloud * 0.92);

  // Two hazy sierras on the horizon, the far one paler.
  float far = ridge(vWorld.x / S, 1.3) * 1.25 + 0.35;
  float near = ridge(vWorld.x / S + 40.0, 4.2) * 0.8;
  col = mix(col, uRidgeFar, step(alt, far) * smoothstep(-0.6, 0.0, alt) * 0.95);
  col = mix(col, mix(uRidgeNear, uRidgeFar, clamp(alt / max(near, 0.01), 0.0, 1.0) * 0.4), step(alt, near));

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

const CITY_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const CITY_FRAGMENT = /* glsl */ `
uniform sampler2D uMask;
uniform vec3 uFar;
uniform vec3 uNear;
uniform vec3 uWindow;
uniform float uLights;
varying vec2 vUv;
void main() {
  vec4 m = texture2D(uMask, vUv);
  if (m.r < 0.5) discard;
  vec3 col = mix(uFar, uNear, m.b);
  col = mix(col, col * 0.82, m.g * (1.0 - uLights));
  col = mix(col, uWindow, m.g * uLights);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

/** The sky is a big backdrop far behind the tower: sizes in its shader scale with this. */
const SKY_SCALE = 4
const HORIZON_Y = 10
const SKY_Z = -48
const CITY_Z = -46
const CITY = { w: 220, h: 30 }
const RAD = Math.PI / 180
/** Cars wrap around past this distance from the middle, out of sight behind the gardens. */
const TRAFFIC_END = 75
const MOONLIGHT = new Color('#3a4a6e').multiplyScalar(0.55)
/** The key light aims at the middle of the tower, from this far away. */
const LIGHT_TARGET = new Vector3(0, 9, 0)
const LIGHT_DISTANCE = 1.8
/** Name of the studio light probe (see Office): its intensity follows the time of day. */
export const STUDIO_PROBE = 'studio-probe'

/** Where a body at (azimuth, elevation) appears on the sky plane behind the tower. */
function skyPoint(azimuth: number, elevation: number, out: { x: number; y: number }) {
  const across = Math.max(-1.3, Math.min(1.3, (((azimuth - 180 + 540) % 360) - 180) / 110))
  out.x = across * 14 * SKY_SCALE
  out.y = HORIZON_Y + (0.25 + elevation * 0.12) * SKY_SCALE
  return out
}

function points(positions: Vector3[], material: PointsMaterial) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions.flatMap((p) => p.toArray()), 3))
  return new Points(geometry, material)
}

function createWorld(building: Building, departments: (DepartmentLook & { name: string })[]) {
  const atlas = atlasTexture(departments, directoryOf(building, departments), floorLabels(building))
  const decor = decorTexture()
  const floor = floorTexture()
  floor.repeat.set((building.bounds.x1 - building.bounds.x0) / 4, (building.bounds.z1 - building.bounds.z0) / 4)
  const glow = glowTexture()
  const rays = raysTexture()
  const skyline = skylineTexture()

  const mats: WorldMaterials = {
    surface: new MeshBasicMaterial({ vertexColors: true }),
    matte: new MeshLambertMaterial({ vertexColors: true }),
    glossy: new MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.05 }),
    floor: new MeshLambertMaterial({ map: floor }),
    prints: new MeshLambertMaterial({ map: atlas }),
    shade: new MeshLambertMaterial({ color: '#f3dcb5', emissive: '#ffb35c', emissiveIntensity: 0, side: DoubleSide }),
    bulb: new MeshBasicMaterial({ color: '#7a6f5f', toneMapped: false }),
    screen: new MeshBasicMaterial({ map: atlas, toneMapped: false }),
    rays: new MeshBasicMaterial({
      map: rays,
      color: '#ffd9a0',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      toneMapped: false,
    }),
    decor: new MeshLambertMaterial({ map: decor }),
    decorGlow: new MeshBasicMaterial({ map: decor, toneMapped: false }),
    // Unlit and front faces only: panes are thin boxes, so their near face is enough, and lighting a
    // pane that is 80% see-through is not worth a lit shader over a large part of the screen.
    glass: new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.2, depthWrite: false }),
    windows: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  }
  const room = buildBuilding(mats, building, departments)

  const sky = new ShaderMaterial({
    vertexShader: SKY_VERTEX,
    fragmentShader: SKY_FRAGMENT,
    uniforms: {
      uTop: { value: new Color() },
      uHorizon: { value: new Color() },
      uSunGlow: { value: new Color() },
      uSun: { value: { x: 0, y: 0 } },
      uMoon: { value: { x: 0, y: 0 } },
      uMoonVis: { value: 0 },
      uStars: { value: 0 },
      uTime: { value: 0 },
      uHorizonY: { value: HORIZON_Y },
      uScale: { value: SKY_SCALE },
      uCloudLit: { value: new Color() },
      uCloudShade: { value: new Color() },
      uRidgeFar: { value: new Color() },
      uRidgeNear: { value: new Color() },
    },
    depthWrite: false,
  })
  const city = new ShaderMaterial({
    vertexShader: CITY_VERTEX,
    fragmentShader: CITY_FRAGMENT,
    uniforms: {
      uMask: { value: skyline },
      uFar: { value: new Color() },
      uNear: { value: new Color() },
      uWindow: { value: new Color('#ffcf7a').multiplyScalar(1.3) },
      uLights: { value: 0 },
    },
  })
  const skyGeometry = new PlaneGeometry(420, 170)
  const cityGeometry = new PlaneGeometry(CITY.w, CITY.h)

  const glowMaterial = (size: number) =>
    new PointsMaterial({
      map: glow,
      size,
      color: '#ffc06a',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    })
  // Glows live in each floor's group, so they hide with it.
  const bulbMaterial = glowMaterial(0.42)
  const lampMaterial = glowMaterial(1.8)
  const glows: Points[] = []
  for (const lv of room.levels) {
    for (const [positions, material] of [[lv.bulbs, bulbMaterial], [lv.lampGlows, lampMaterial]] as const) {
      if (!positions.length) continue
      const p = points(positions, material)
      lv.group.add(p)
      glows.push(p)
    }
  }
  const lightTarget = new Object3D()
  lightTarget.position.copy(LIGHT_TARGET)

  return { room, mats, sky, city, skyGeometry, cityGeometry, glows, glowMaterials: [bulbMaterial, lampMaterial], lightTarget, textures: [atlas, decor, floor, glow, rays, skyline] }
}

type World = ReturnType<typeof createWorld>

interface Lights {
  key: DirectionalLight | null
  fill: DirectionalLight | null
  hemi: HemisphereLight | null
  lamps: (PointLight | null)[]
  scene: Scene
}

/** Per-frame work, outside React: follows the sun and pushes colours into lights and materials. */
class WorldDriver {
  private readonly world: World
  private elevation = 0
  private azimuth = 180
  private started = false
  private lastTarget = 0
  private target = { elevation: 0, azimuth: 180 }
  private shown = new Date(0)
  private applied = Number.NaN
  private readonly daylight = createDaylight()
  private readonly dayPos = new Vector3()
  private readonly nightPos = new Vector3(4, 24, 14)
  private readonly spot = { x: 0, y: 0 }
  private readonly tint = new Color()
  private readonly light = new Color()
  private top = Number.POSITIVE_INFINITY

  constructor(world: World) {
    this.world = world
  }

  invalidate() {
    this.applied = Number.NaN
  }

  /** Hides every floor above `top`, with its lamps and glows. */
  showUpTo(top: number) {
    for (const lv of this.world.room.levels) lv.group.visible = lv.level <= top
    this.top = top
    this.invalidate()
  }

  frame(delta: number, elapsed: number, reducedMotion: boolean, lights: Lights) {
    const { world } = this
    const now = Date.now()
    if (now - this.lastTarget > 1000 || !this.started) {
      this.shown = shownDate(useDayTime.getState(), new Date(now))
      this.target = sunPosition(this.shown)
      this.lastTarget = now
    }
    // Glide to the target so switching presets sweeps the sky instead of jumping.
    const k = !this.started || reducedMotion ? 1 : 1 - Math.exp(-delta * 1.8)
    this.elevation += (this.target.elevation - this.elevation) * k
    this.azimuth += (((this.target.azimuth - this.azimuth + 540) % 360) - 180) * k
    this.started = true

    // Written as !(<=) so the NaN set by invalidate() also triggers it.
    if (!(Math.abs(this.elevation - this.applied) <= 0.02)) {
      this.applied = this.elevation
      this.apply(lights)
    }

    // Clouds drift and stars twinkle.
    if (!reducedMotion) world.sky.uniforms.uTime.value += delta

    // Clock hands show the time on display (the preset's, or the real one)
    const t = madridTime(this.shown)
    const minutes = t.minute + t.second / 60
    world.room.minuteHand.rotation.z = -(minutes / 60) * Math.PI * 2
    world.room.hourHand.rotation.z = -(((t.hour % 12) + minutes / 60) / 12) * Math.PI * 2

    if (!reducedMotion) (world.mats.screen as MeshBasicMaterial).color.setHSL((elapsed * 0.04) % 1, 0.35, 0.82)
    if (!reducedMotion) {
      for (const { car, speed } of world.room.traffic) {
        car.position.x += speed * Math.min(delta, 0.1)
        if (car.position.x > TRAFFIC_END) car.position.x = -TRAFFIC_END
        else if (car.position.x < -TRAFFIC_END) car.position.x = TRAFFIC_END
      }
    }
  }

  private apply({ key, fill, hemi, lamps, scene }: Lights) {
    const { world, tint } = this
    const d = daylightFor(this.elevation, this.daylight)
    const sky = world.sky.uniforms
    sky.uTop.value.copy(d.skyTop)
    sky.uHorizon.value.copy(d.skyHorizon)
    sky.uSunGlow.value.copy(d.sunGlow).multiplyScalar(Math.max(0, Math.min(1, (this.elevation + 6) / 6)))
    sky.uSun.value = { ...skyPoint(this.azimuth, this.elevation, this.spot) }
    sky.uMoon.value = { ...skyPoint(this.azimuth + 180, -this.elevation * 0.8 + 18, this.spot) }
    sky.uMoonVis.value = d.stars
    sky.uStars.value = d.stars
    // Clouds catch the sun: white by day, peach at dusk, slate under the moon.
    const day = Math.max(0, Math.min(1, 1 - d.stars))
    sky.uCloudLit.value.copy(d.skyTop).multiplyScalar(1.7).lerp(tint.set('#ffffff'), day * 0.9).lerp(d.sunGlow, 0.18 * day)
    sky.uCloudShade.value.copy(d.skyTop).lerp(d.skyHorizon, 0.5).multiplyScalar(0.92 + 0.15 * day).lerp(tint.set('#dfe6f2'), day * 0.45)
    sky.uRidgeFar.value.copy(d.skyHorizon).lerp(d.city, 0.28)
    sky.uRidgeNear.value.copy(d.skyHorizon).lerp(d.city, 0.5).lerp(tint.set('#6f8f7a'), 0.18 * day)

    const city = world.city.uniforms
    city.uFar.value.copy(d.city).lerp(d.skyHorizon, 0.35)
    city.uNear.value.copy(d.city).multiplyScalar(0.78)
    city.uLights.value = d.lamps

    if (key) {
      const az = this.azimuth * RAD
      const el = Math.max(4, this.elevation) * RAD
      // Artistic, not physical: the sun sweeps left to right but always lights the agents' faces.
      this.dayPos.set(-Math.sin(az) * Math.cos(el) * 28, 6 + Math.sin(el) * 28, 18)
      key.position.lerpVectors(this.dayPos, this.nightPos, d.keyInterior).multiplyScalar(LIGHT_DISTANCE).add(LIGHT_TARGET)
      key.color.copy(d.key)
      key.intensity = d.keyIntensity
    }
    if (fill) {
      fill.color.copy(d.fill)
      fill.intensity = d.fillIntensity
    }
    if (hemi) {
      hemi.color.copy(d.hemiSky)
      hemi.groundColor.copy(d.hemiGround)
      hemi.intensity = d.hemiIntensity
    }
    // Unlit outdoors: what a Lambert surface facing the sky would get (irradiance / π) by day; at
    // night the interior lamps do not reach it, only a little blue moonlight.
    const surface = (world.mats.surface as MeshBasicMaterial).color
    const daylit = 1 - d.keyInterior
    surface.copy(d.hemiSky).multiplyScalar(d.hemiIntensity)
    if (key) {
      const dir = this.dayPos.copy(key.position).sub(LIGHT_TARGET).normalize()
      surface.add(this.light.copy(d.key).multiplyScalar(d.keyIntensity * Math.max(0, dir.y)))
    }
    surface.multiplyScalar(daylit / Math.PI).add(this.light.copy(MOONLIGHT).multiplyScalar(1 - daylit))

    // Glass is tinted like the walls, warmer at night when the rooms behind it are lit.
    ;(world.mats.glass as MeshBasicMaterial).color.copy(surface).lerp(tint.set('#ffe2b8'), d.lamps * 0.5)
    // City windows: sky-blue glass by day, warm lit rooms after dark.
    ;(world.mats.windows as MeshBasicMaterial).color.copy(surface).multiply(tint.set('#a9c2d6')).lerp(this.light.set('#f6c47e'), d.lamps * 0.85)
    // Every lit pixel pays for every point light, even a dark or distant one: off by day and above the cut.
    lamps.forEach((light, i) => {
      if (!light) return
      light.intensity = d.lamps * 5
      light.visible = d.lamps > 0.02 && world.room.lamps[i].level <= this.top
    })
    ;(world.mats.shade as MeshLambertMaterial).emissiveIntensity = d.lamps * 0.95
    ;(world.mats.bulb as MeshBasicMaterial).color.set('#7a6f5f').lerp(tint.set('#ffd27a').multiplyScalar(1.6), d.lamps)
    const rays = world.mats.rays as MeshBasicMaterial
    rays.opacity = d.rays * 0.16
    rays.color.copy(d.sunGlow).lerp(tint.set('#fff3dc'), 0.4)
    rays.visible = d.rays > 0.01
    for (const material of world.glowMaterials) {
      material.opacity = d.lamps * 0.9
      material.visible = d.lamps > 0.02
    }
    const probe = scene.getObjectByName(STUDIO_PROBE)
    if (probe instanceof LightProbe) probe.intensity = d.environment
    if (scene.background instanceof Color) scene.background.copy(d.background)
    else scene.background = d.background.clone()
  }
}

interface Props {
  building: Building
  departments: (DepartmentLook & { name: string })[]
  /** Highest floor drawn: the ones above are hidden to look into it from above. */
  visibleTop: number
  shadows: boolean
  lampLights: boolean
  reducedMotion: boolean
}

/**
 * The office tower, lit by Madrid's real sun: dawn, day, sunset and a cosy night with lamps and
 * string lights. Light and colours are recomputed from the sun's elevation each frame (cheap: a
 * handful of uniforms), geometry never changes.
 */
export function OfficeWorld({ building, departments, visibleTop, shadows, lampLights, reducedMotion }: Props) {
  const scene = useThree((s) => s.scene)
  const key = useRef<DirectionalLight>(null)
  const fill = useRef<DirectionalLight>(null)
  const hemi = useRef<HemisphereLight>(null)
  const lamps = useRef<(PointLight | null)[]>([])

  // Rebuilt only when the floor plan changes (a department or an agent added or removed).
  const world = useMemo(() => createWorld(building, departments), [building, departments])
  const driver = useMemo(() => new WorldDriver(world), [world])

  useEffect(
    () => () => {
      world.room.geometries.forEach((g) => g.dispose())
      Object.values(world.mats).forEach((m) => m.dispose())
      ;[world.sky, world.city, ...world.glowMaterials].forEach((m) => m.dispose())
      ;[world.skyGeometry, world.cityGeometry, ...world.glows.map((g) => g.geometry)].forEach((g) => g.dispose())
      world.textures.forEach((t) => t.dispose())
    },
    [world],
  )

  useEffect(() => driver.showUpTo(visibleTop), [driver, visibleTop])
  // Lights that mount later (quality change) need the current values: re-apply on the next frame.
  useEffect(() => driver.invalidate(), [driver, lampLights, shadows])

  useFrame((state, delta) => {
    driver.frame(delta, state.clock.elapsedTime, reducedMotion, {
      key: key.current,
      fill: fill.current,
      hemi: hemi.current,
      lamps: lamps.current,
      scene,
    })
  })

  return (
    <>
      <hemisphereLight ref={hemi} />
      <primitive object={world.lightTarget} />
      <directionalLight
        ref={key}
        target={world.lightTarget}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
        shadow-camera-near={1}
        shadow-camera-far={140}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
      <directionalLight ref={fill} position={[0, 12, -24]} />
      {lampLights &&
        world.room.lamps.map((lamp, i) => (
          <pointLight
            key={i}
            ref={(l) => {
              lamps.current[i] = l
            }}
            position={lamp.at}
            color="#ffb867"
            distance={8}
            decay={2}
            intensity={0}
          />
        ))}
      <primitive object={world.room.root} />
      <mesh geometry={world.skyGeometry} material={world.sky} position={[0, 40, SKY_Z]} />
      <mesh geometry={world.cityGeometry} material={world.city} position={[0, CITY.h / 2 - 1, CITY_Z]} />
    </>
  )
}
