import {
  AdditiveBlending,
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  type Material,
  Matrix4,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  Sphere,
  Vector3,
} from 'three'
import { type Building, FLOOR_HEIGHT, type SpotKind } from '../../domain/building'
import { BuildingNav } from '../../domain/nav'
import { type AgentInput, OfficeSim, hash } from '../../domain/simulation'
import type { Activity, AgentStatus, Department } from '../../types'
import { type Accessory, themeFor } from '../world/themes'
import { type AccessoryJoint, accessoryGeometry } from './accessories'
import { PARTS, type Part, createRig, partGeometries, poseRig } from './rig'

// Everything the agents do on screen, outside React: steps the simulation, poses one shared rig per
// agent and copies its joints into instanced meshes. React only mounts the meshes and the labels.

const EYE: Record<AgentStatus, string> = {
  IDLE: '#efeaff',
  WORKING: '#8fe3ff',
  WAITING: '#ffc44d',
  ERROR: '#ff6b6b',
  OFFLINE: '#9aa0a8',
}
const MARKER: Record<AgentStatus, string> = {
  IDLE: '#8b5cf6',
  WORKING: '#3b82f6',
  WAITING: '#f59e0b',
  ERROR: '#ef4444',
  OFFLINE: '#6b7280',
}
const SEAT_HEIGHT: Partial<Record<SpotKind, number>> = { sofa: 0.52, armchair: 0.44, bistro: 0.42, beanbag: 0.33, bench: 0.44, meeting: 0.4, deckchair: 0.33 }
/** Standing on something: a treadmill's belt. */
const STAND_ON: Partial<Record<SpotKind, number>> = { treadmill: 0.16 }
const DESK_SEAT = 0.38
const BUSY: AgentStatus[] = ['WORKING', 'WAITING', 'ERROR']
/** Only interactions this recent are acted out: history loaded at start-up is not replayed. */
const FRESH_MS = 20_000
const PACKET_SECONDS = 1.3
const PACKETS = 10

export interface Visit {
  from: string
  to: string
}

interface Packet {
  from: Vector3
  to: Vector3
  start: number
  color: Color
}

export class Crowd {
  readonly meshes: InstancedMesh[]
  readonly packetMesh: InstancedMesh
  readonly ids: string[]
  /** Parts that cast shadows when shadows are on. */
  readonly shadowParts = new Set<InstancedMesh>()
  private readonly sim: OfficeSim
  private readonly building: Building
  private readonly parts: Record<Part, InstancedMesh>
  /** One mesh per accessory worn in this building; each agent shows only its department's. */
  private readonly accessories: { kind: Accessory; joint: AccessoryJoint; mesh: InstancedMesh }[] = []
  /** Per agent: which accessory mesh it wears and its instance there (instances are only the wearers). */
  private readonly wearing: ({ mesh: InstancedMesh; joint: AccessoryJoint; slot: number } | undefined)[]
  private readonly materials: Material[]
  private readonly rig = createRig()
  private readonly spotKinds: Map<string, SpotKind>
  private readonly departmentColor = new Map<string, string>()
  private readonly anchors = new Map<string, Object3D>()
  private readonly anchorRefs = new Map<string, (o: Object3D | null) => void>()
  private readonly packets: Packet[] = []
  private readonly listeners = new Set<() => void>()
  private visits: Visit[] = []
  private visitsKey = ''
  /** Agents without a label: out of sight (in a lift, above the floor shown) or below a floor shown on its own. */
  private hidden = new Set<string>()
  private hiddenKey = ''
  private top = Number.POSITIVE_INFINITY
  private solo = false
  private lastActivity = 0
  private time = 0
  private readonly dummy = new Object3D()
  private readonly color = new Color()
  private readonly head = new Vector3()

  constructor(building: Building, random: () => number = Math.random) {
    this.building = building
    this.sim = new OfficeSim(building, new BuildingNav(building), random)
    this.ids = Object.keys(building.desks)
    this.spotKinds = new Map(building.spots.map((s) => [s.id, s.kind]))
    const n = Math.max(1, this.ids.length)

    const geometries = partGeometries()
    const graphite = new MeshLambertMaterial({ color: '#2f3238' })
    const cloth = new MeshLambertMaterial({ color: '#ffffff' })
    const helmet = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.32, metalness: 0.05 })
    const visor = new MeshStandardMaterial({ color: '#1b2130', roughness: 0.2, metalness: 0.2 })
    const glow = new MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
    const blob = new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.2, depthWrite: false })
    const blush = new MeshBasicMaterial({ color: '#ff8fb1', transparent: true, opacity: 0.85 })
    const worn = new MeshLambertMaterial({ vertexColors: true })
    const packet = new MeshBasicMaterial({ color: '#ffffff', toneMapped: false, transparent: true, blending: AdditiveBlending, depthWrite: false })
    this.materials = [graphite, cloth, helmet, visor, glow, blob, packet, blush, worn]
    const material: Record<Part, Material> = {
      legL: graphite, legR: graphite, antenna: graphite,
      torso: cloth, armL: cloth, armR: cloth,
      helmet, visor,
      eyeL: glow, eyeR: glow, tip: glow, marker: glow,
      blob,
      cheeks: blush,
    }
    // The whole building as bounds: instances move every frame, so per-frame bounds are not worth it.
    const b = building.bounds
    const height = building.floors.length * FLOOR_HEIGHT
    const bounds = new Sphere(new Vector3((b.x0 + b.x1) / 2, height / 2, (b.z0 + b.z1) / 2), Math.hypot(b.x1 - b.x0, b.z1 - b.z0, height) / 2 + 2)
    const parts = {} as Record<Part, InstancedMesh>
    for (const part of PARTS) {
      const mesh = new InstancedMesh(geometries[part], material[part], n)
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      mesh.count = this.ids.length
      mesh.boundingSphere = bounds
      if (part !== 'blob' && part !== 'marker' && part !== 'cheeks' && !part.startsWith('eye')) this.shadowParts.add(mesh)
      mesh.receiveShadow = false
      mesh.name = `agents-${part}`
      parts[part] = mesh
    }
    this.parts = parts

    // Accessories: whatever the department's theme says its agents wear.
    const byDepartment = new Map(building.rooms.map((r) => [r.departmentId, themeFor(r.departmentId, r.index).accessory]))
    const kinds = this.ids.map((id) => byDepartment.get(building.desks[id].departmentId))
    this.wearing = kinds.map(() => undefined)
    for (const kind of new Set(kinds)) {
      if (!kind) continue
      const wearers = kinds.flatMap((k, i) => (k === kind ? [i] : []))
      const { geometry, joint } = accessoryGeometry(kind)
      const mesh = new InstancedMesh(geometry, worn, wearers.length)
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      mesh.boundingSphere = bounds
      mesh.name = `agents-${kind}`
      this.shadowParts.add(mesh)
      this.accessories.push({ kind, joint, mesh })
      wearers.forEach((i, slot) => (this.wearing[i] = { mesh, joint, slot }))
    }
    this.meshes = [...PARTS.map((p) => parts[p]), ...this.accessories.map((a) => a.mesh)]
    // Colour buffers exist from the start, so materials compile once with instance colours.
    for (const part of ['helmet', 'torso', 'armL', 'armR', 'eyeL', 'eyeR', 'tip', 'marker'] as const) {
      for (let i = 0; i < n; i++) parts[part].setColorAt(i, TINT)
    }

    this.packetMesh = new InstancedMesh(new OctahedronGeometry(0.11, 0), packet, PACKETS)
    this.packetMesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.packetMesh.boundingSphere = bounds
    for (let i = 0; i < PACKETS; i++) this.packetMesh.setColorAt(i, TINT)
    this.packetMesh.count = 0
    this.packetMesh.frustumCulled = false
  }

  dispose() {
    for (const mesh of [...this.meshes, this.packetMesh]) mesh.geometry.dispose()
    for (const m of this.materials) m.dispose()
    for (const mesh of [...this.meshes, this.packetMesh]) mesh.dispose()
  }

  /** Agent id behind an instance of any part (click handling). */
  agentAt(instanceId: number | undefined): string | undefined {
    return instanceId === undefined ? undefined : this.ids[instanceId]
  }

  sync(departments: Department[]) {
    const inputs: AgentInput[] = []
    for (const d of departments) {
      this.departmentColor.set(d.id, d.color)
      for (const a of d.agents) inputs.push({ id: a.id, departmentId: d.id, status: a.status, kind: a.kind })
    }
    this.sim.sync(inputs)
    // Helmets wear the department colour, hoodies a soft tint of it.
    this.ids.forEach((id, i) => {
      const agent = this.sim.agents.get(id)
      const base = this.departmentColor.get(agent?.departmentId ?? '') ?? '#9aa0a8'
      this.parts.helmet.setColorAt(i, this.color.set(base))
      this.parts.torso.setColorAt(i, this.color.set(base).lerp(TINT, 0.78))
      this.parts.armL.setColorAt(i, this.color)
      this.parts.armR.setColorAt(i, this.color)
    })
    for (const part of ['helmet', 'torso', 'armL', 'armR'] as const) {
      const colors = this.parts[part].instanceColor
      if (colors) colors.needsUpdate = true
    }
  }

  /** New activity from the feed: one agent asking another is acted out as a visit. */
  onActivity(feed: Activity[]) {
    const fresh = feed.filter((a) => a.id > this.lastActivity)
    if (fresh.length === 0) return
    this.lastActivity = Math.max(this.lastActivity, ...fresh.map((a) => a.id))
    const now = Date.now()
    for (const a of [...fresh].reverse()) {
      if (!a.fromAgentId || a.fromAgentId === a.agentId) continue
      if (now - new Date(a.createdAt).getTime() > FRESH_MS) continue
      this.sendPacket(a.fromAgentId, a.agentId)
      this.sim.visit(a.fromAgentId, a.agentId)
    }
  }

  /** Who is walking over to whom right now; stable identity until it changes. */
  getVisits = (): Visit[] => this.visits

  /** Agents out of sight right now; stable identity until it changes. */
  getHidden = (): ReadonlySet<string> => this.hidden

  /**
   * Floors above this one are hidden, and so is everyone on them. With `solo` that floor is looked
   * at on its own: the people on the floors under it keep walking but lose their labels.
   */
  setVisibleTop(top: number, solo = false) {
    this.top = top
    this.solo = solo
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Stable callback ref: the label for `id` follows that agent's head. */
  anchorRef(id: string) {
    let ref = this.anchorRefs.get(id)
    if (!ref) {
      ref = (o: Object3D | null) => {
        if (o) this.anchors.set(id, o)
        else this.anchors.delete(id)
      }
      this.anchorRefs.set(id, ref)
    }
    return ref
  }

  frame(delta: number, reducedMotion: boolean) {
    const dt = Math.min(Math.max(delta, 0), 0.1)
    this.time += dt
    this.sim.step(dt)

    let hiddenKey = ''
    this.ids.forEach((id, i) => {
      const a = this.sim.agents.get(id)
      if (!a) {
        this.hide(i)
        return
      }
      const away = a.inLift || a.floor > this.top
      if (away) this.hide(i)
      if (away || (this.solo && a.floor < this.top)) hiddenKey += `${id};`
      const kind = a.spotId && a.activity === 'break' && a.path.length === 0 ? this.spotKinds.get(a.spotId) : undefined
      const seatHeight = kind ? (SEAT_HEIGHT[kind] ?? DESK_SEAT) : DESK_SEAT
      const busy = BUSY.includes(a.status)
      const blink = poseRig(this.rig, {
        x: a.x,
        y: a.y + (kind ? (STAND_ON[kind] ?? 0) : 0),
        z: a.z,
        yaw: a.yaw,
        pose: a.pose,
        seated: a.seated,
        seatHeight,
        stride: a.stride,
        time: this.time,
        phase: (hash(id) % 1000) / 37,
        busy,
        still: reducedMotion,
      })
      const anchor = this.anchors.get(id)
      if (anchor) {
        this.head.setFromMatrixPosition(this.rig.nodes.helmet.matrixWorld)
        anchor.position.set(this.head.x, this.head.y + 0.62, this.head.z)
      }
      if (away) return
      for (const part of PARTS) this.parts[part].setMatrixAt(i, this.rig.nodes[part].matrixWorld)
      const worn = this.wearing[i]
      if (worn) worn.mesh.setMatrixAt(worn.slot, (worn.joint === 'head' ? this.rig.head : this.rig.spine).matrixWorld)
      if (blink) {
        for (const eye of ['eyeL', 'eyeR'] as const) {
          this.dummy.matrix.copy(this.rig.nodes[eye].matrixWorld)
          this.dummy.matrix.scale(SQUASH)
          this.parts[eye].setMatrixAt(i, this.dummy.matrix)
        }
      }
      this.color.set(EYE[a.status])
      this.parts.eyeL.setColorAt(i, this.color)
      this.parts.eyeR.setColorAt(i, this.color)
      this.parts.tip.setColorAt(i, this.color)
      this.parts.marker.setColorAt(i, this.color.set(MARKER[a.status]))
    })
    if (hiddenKey !== this.hiddenKey) {
      this.hiddenKey = hiddenKey
      this.hidden = new Set(hiddenKey.split(';').filter(Boolean))
      for (const listener of this.listeners) listener()
    }
    for (const mesh of this.meshes) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    this.updatePackets()
    this.updateVisits()
  }

  private hide(i: number) {
    for (const part of PARTS) this.parts[part].setMatrixAt(i, HIDDEN)
    const worn = this.wearing[i]
    if (worn) worn.mesh.setMatrixAt(worn.slot, HIDDEN)
  }

  private sendPacket(fromId: string, toId: string) {
    const from = this.sim.agents.get(fromId)
    const desk = this.building.desks[toId]
    if (!from || !desk) return
    if (this.packets.length >= PACKETS) this.packets.shift()
    this.packets.push({
      from: new Vector3(from.x, from.y + 1.3, from.z),
      to: new Vector3(desk.x, desk.floor * FLOOR_HEIGHT + 1.3, desk.z),
      start: this.time,
      color: new Color(this.departmentColor.get(from.departmentId) ?? '#ffffff').lerp(TINT, 0.25),
    })
  }

  /** Little glowing envelopes flying in an arc from the asker to the other desk. */
  private updatePackets() {
    for (let i = this.packets.length - 1; i >= 0; i--) {
      if (this.time - this.packets[i].start > PACKET_SECONDS) this.packets.splice(i, 1)
    }
    this.packets.forEach((p, i) => {
      const k = (this.time - p.start) / PACKET_SECONDS
      const d = this.dummy
      d.position.lerpVectors(p.from, p.to, k)
      d.position.y += Math.sin(k * Math.PI) * (1.2 + p.from.distanceTo(p.to) * 0.12)
      d.rotation.set(0, this.time * 6, 0)
      d.scale.setScalar(Math.sin(k * Math.PI) * 0.6 + 0.6)
      d.updateMatrix()
      this.packetMesh.setMatrixAt(i, d.matrix)
      this.packetMesh.setColorAt(i, p.color)
    })
    this.packetMesh.count = this.packets.length
    this.packetMesh.instanceMatrix.needsUpdate = true
    if (this.packetMesh.instanceColor) this.packetMesh.instanceColor.needsUpdate = true
  }

  private updateVisits() {
    let key = ''
    for (const a of this.sim.agents.values()) if (a.activity === 'visit' && a.partner) key += `${a.id}>${a.partner};`
    if (key === this.visitsKey) return
    this.visitsKey = key
    this.visits = key
      .split(';')
      .filter(Boolean)
      .map((pair) => {
        const [from, to] = pair.split('>')
        return { from, to }
      })
    for (const listener of this.listeners) listener()
  }
}

const TINT = new Color('#fbf7ef')
const SQUASH = new Vector3(1, 0.12, 1)
const HIDDEN = new Matrix4().makeScale(0, 0, 0)
