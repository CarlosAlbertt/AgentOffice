import { type BufferGeometry, Group, Mesh, type Object3D, Vector3 } from 'three'
import { type AmenityKind, BACK_Z, type Building, CEILING, type Point, ROOM_FRONT_Z, type RoomLayout, floorLabel, levelY } from '../../domain/building'
import { bakeStatic, shadeContacts } from './bakeStatic'
import { FLOOR_SIGNS, departmentSignRect } from './atlas'
import { type AmenityOut, amenity } from './amenities'
import { dressRoom, furnishRoom } from './decorate'
import { workstation } from './furniture'
import { C, Kit, type LevelOut, type WorldMaterials } from './kit'
import { corridor } from './corridor'
import { type Traffic, outdoors } from './outdoors'
import { backWall, core, doorSign, floorSurface, front, partitions, sides, slab } from './structure'
import type { DirectoryLine } from './textures'
import { type Theme, themeFor } from './themes'

// The office tower around the agents, floor by floor: the structure, each department's room in its
// own style, the shared areas and, on the ground floor, the street outside. Every floor is a group
// of its own, so the floors above one can be hidden to look into it from above. Static geometry is
// merged per floor and material at the end; only the café clock hands move.

export interface BuiltBuilding {
  root: Group
  /** One per floor, bottom to top (the roof terrace last). */
  levels: LevelOut[]
  geometries: BufferGeometry[]
  hourHand: Object3D
  minuteHand: Object3D
  /** Lamps that light their surroundings at night, in world coordinates. */
  lamps: { level: number; at: Vector3 }[]
  /** Cars driving along the street (ground floor). */
  traffic: Traffic[]
}

export interface DepartmentLook {
  id: string
  color: string
}

export const AMENITY_NAME: Record<AmenityKind, string> = {
  lobby: 'Recepción',
  cafe: 'Cafetería',
  leisure: 'Ocio',
  lounge: 'Descanso',
  boardroom: 'Sala de juntas',
  gym: 'Gimnasio',
  meeting: 'Reuniones',
  terrace: 'Terraza',
}

/** Who is on each floor, for the lobby directory. */
export function directoryOf(b: Building, departments: { id: string; name: string }[]): DirectoryLine[] {
  const names = new Map(departments.map((d) => [d.id, d.name]))
  return b.floors.map((f) => ({
    label: floorLabel(b, f.level),
    names: [
      ...b.rooms.filter((r) => r.floor === f.level).map((r) => names.get(r.departmentId) ?? r.departmentId),
      ...b.amenities.filter((a) => a.floor === f.level).map((a) => AMENITY_NAME[a.kind]),
    ],
  }))
}

/** Labels of the lift plaques: the floors in order, the roof always on the last plaque. */
export function floorLabels(b: Building): string[] {
  const labels = b.floors.filter((f) => !f.roof).slice(0, FLOOR_SIGNS - 1).map((f) => floorLabel(b, f.level))
  labels[FLOOR_SIGNS - 1] = 'Azotea'
  return labels
}

function room(k: Kit, lv: LevelOut, b: Building, r: RoomLayout, color: string, signIndex: number, theme: Theme) {
  let seed = r.index * 7
  for (const d of Object.values(b.desks)) if (d.departmentId === r.departmentId) workstation(k, lv, d.x, d.z, color, seed++, false, theme)
  for (const d of b.freeDesks) if (d.departmentId === r.departmentId) workstation(k, lv, d.x, d.z, color, seed++, true, theme)
  dressRoom(k, r, theme)
  airConditioner(k, (r.bounds.x0 + r.bounds.x1) / 2 + 1.3)
  furnishRoom(k, r, theme, color)
  if (signIndex >= 0) doorSign(k, departmentSignRect(signIndex), r.door)
}

/** Split air-conditioning unit high on the back wall, over the window. */
function airConditioner(k: Kit, x: number) {
  const z = BACK_Z + 0.14
  k.soft(0.95, 0.3, 0.22, 0.05, '#f4f2ee', x, CEILING - 0.42, z, { mat: 'glossy' })
  k.box(0.8, 0.025, 0.02, '#c9ccd0', x, CEILING - 0.53, z + 0.1, { shadow: false })
  k.box(0.05, 0.03, 0.01, '#5fcf7a', x + 0.38, CEILING - 0.36, z + 0.112, { shadow: false })
}

/** Builds the whole tower. Geometry is merged per floor and material; dispose `geometries` when done. */
export function buildBuilding(mats: WorldMaterials, b: Building, departments: DepartmentLook[]): BuiltBuilding {
  const root = new Group()
  root.name = 'office-building'
  const levels: LevelOut[] = b.floors.map((f) => {
    const group = new Group()
    group.name = `floor-${f.level}`
    group.position.y = levelY(f.level)
    root.add(group)
    return { level: f.level, group, bulbs: [], lampGlows: [] }
  })
  const extras: AmenityOut = { hourHand: new Group(), minuteHand: new Group(), lamps: [] }
  const looks = new Map(departments.map((d) => [d.id, d.color]))
  let traffic: Traffic[] = []

  for (const f of b.floors) {
    const lv = levels[f.level]
    const k = new Kit(mats, lv.group)
    if (f.level === 0) traffic = outdoors(k, lv, b)
    slab(k, f.level)
    floorSurface(k, f.roof)
    if (!f.roof) backWall(k, f.level)
    sides(k, f.roof)
    const rooms = b.rooms.filter((r) => r.floor === f.level)
    const amenities = b.amenities.filter((a) => a.floor === f.level)
    const doors: Point[] = [...rooms.map((r) => r.door), ...amenities.filter((a) => a.enclosed).map((a) => ({ x: (a.bounds.x0 + a.bounds.x1) / 2, z: ROOM_FRONT_Z }))]
    partitions(k, f.walls, doors)
    if (!f.roof) corridor(k, f.level, doors)
    core(k, f.level, f.roof)
    front(k, lv, f.level, f.roof)
    for (const r of rooms) {
      const index = departments.findIndex((d) => d.id === r.departmentId)
      room(k, lv, b, r, looks.get(r.departmentId) ?? C.sage, index, themeFor(r.departmentId, index))
    }
    for (const a of amenities) amenity(k, lv, a, b, extras)
  }

  const geometries = bakeStatic(root, new Set<Object3D>([...levels.map((l) => l.group), extras.hourHand, extras.minuteHand, ...traffic.map((t) => t.car)]))
  for (const lv of levels) {
    for (const child of lv.group.children) {
      if (!(child instanceof Mesh)) continue
      if (child.material === mats.matte || child.material === mats.glossy) shadeContacts(child.geometry)
      // Floors, carpets and glass only receive shadows.
      if (child.material === mats.floor || child.material === mats.glass) child.castShadow = false
    }
  }
  return {
    root,
    levels,
    geometries,
    hourHand: extras.hourHand,
    minuteHand: extras.minuteHand,
    traffic,
    lamps: extras.lamps.map(({ level, at }) => ({ level, at: new Vector3(at.x, at.y + levelY(level), at.z) })),
  }
}
