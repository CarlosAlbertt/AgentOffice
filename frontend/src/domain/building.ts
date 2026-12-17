// Floor plan of the office tower. Pure data: the scene draws it, the navigation walks it.
//
// Front view: a cut-away tower, every floor visible at once (z grows towards the camera).
//
//   Azotea   terrace deck · · · · · · │lifts│ · · · · · · roof garden
//   P3       [ Dirección ][S. juntas] │lifts│ [Gimnasio ][Reuniones]
//   P2       [   RR. HH. ][ Descanso] │lifts│ [Finanzas ][  Legal  ]
//   P1       [Programación][  Ocio  ] │lifts│ [ Sistemas][Marketing]
//   PB       [      Recepción       ] │lifts│ [Cafetería][  Ventas ]
//
// One floor seen from above:
//
//   z = -4.5  ┌─────────┬─────────┬───────┬─────────┬─────────┐  back wall with windows
//             │  bay 0  │  bay 1  │ lifts │  bay 2  │  bay 3  │
//   z = -2.4  │         │         ├─┤ ├─┤ │         │         │  lift doors
//   z =  1.5  ├───┤ ├───┴───┤ ├───┤ lobby ├───┤ ├───┴───┤ ├───┤  glass fronts with a door
//             │                    corridor                    │
//   z =  3.9  └────────────────────────────────────────────────┘  open front: the camera side
//
// Departments get the bays (sales on the ground floor, management at the top); each upper floor
// keeps one bay for a shared area. Agents change floors by lift. x grows to the right; a yaw of 0
// faces +z, the camera.

export interface Point {
  x: number
  z: number
}

/** A point on a given floor (0 = ground floor). */
export interface Place extends Point {
  floor: number
}

/** Where someone stands or sits, and which way they face. */
export interface Seat extends Place {
  yaw: number
}

/** Axis-aligned rectangle on the floor. */
export interface Rect {
  x0: number
  z0: number
  x1: number
  z1: number
}

/** solid: plaster up to the ceiling. partition: a plaster base with glass above. glass: a glass front. */
export type WallKind = 'solid' | 'partition' | 'glass'

export interface Wall extends Rect {
  kind: WallKind
}

export interface Desk {
  agentId: string
  departmentId: string
  floor: number
  /** Centre of the desk top. */
  x: number
  z: number
  /** The agent's chair, behind the desk, facing the camera. */
  seat: Seat
  /** Where a colleague stands to talk to the agent, across the desk. */
  visitor: Seat
}

/**
 * Corners kept free of desks for each department's own furniture. "back" pieces stand against the
 * back wall (tall pieces fit), "front" ones by the glass front (low pieces only, never hiding desks).
 */
export type DecorSlot = 'backLeft' | 'backRight' | 'backCenter' | 'frontLeft' | 'frontRight'

export interface RoomLayout {
  departmentId: string
  index: number
  floor: number
  bay: number
  bounds: Rect
  /** Middle of the doorway, on the corridor side. */
  door: Point
  decor: Partial<Record<DecorSlot, Rect>>
}

export type AmenityKind = 'lobby' | 'cafe' | 'leisure' | 'lounge' | 'boardroom' | 'gym' | 'meeting' | 'terrace'

/** A shared area: the lobby, the café, a games room, the roof terrace... */
export interface Amenity {
  kind: AmenityKind
  floor: number
  bounds: Rect
  /** Behind a glass front with a door, like a department; otherwise open to the corridor. */
  enclosed: boolean
}

export type SpotKind =
  | 'counter'
  | 'bistro'
  | 'cooler'
  | 'sofa'
  | 'armchair'
  | 'arcade'
  | 'beanbag'
  | 'pingpong'
  | 'bench'
  | 'meeting'
  | 'treadmill'
  | 'mat'
  | 'deckchair'
  | 'rail'

/** A place to spend a break. */
export interface Spot extends Seat {
  id: string
  kind: SpotKind
  amenity: AmenityKind
  sit: boolean
}

export interface FloorPlan {
  level: number
  /** The roof terrace: no walls, no ceiling. */
  roof: boolean
  walls: Wall[]
  /** Furniture footprints that block walking (desks, counters, tables) and the lift shafts. */
  obstacles: Rect[]
}

/** A lift shaft: agents wait at its door on one floor and step out of it on another. */
export interface Elevator {
  id: string
  x: number
  door: Point
}

export interface Building {
  /** Footprint, the same on every floor. */
  bounds: Rect
  /** Index = level: 0 is the ground floor, the last one the roof terrace. */
  floors: FloorPlan[]
  rooms: RoomLayout[]
  amenities: Amenity[]
  desks: Record<string, Desk>
  spots: Spot[]
  elevators: Elevator[]
  /** Planned agents get no desk yet; their department shows the free chairs. */
  freeDesks: { departmentId: string; floor: number; x: number; z: number }[]
}

export interface DepartmentPlan {
  id: string
  agents: { id: string; kind: string }[]
}

export const BAY_WIDTH = 7.2
export const CORE_WIDTH = 6
export const BAYS = 4
export const HALF_WIDTH = (BAYS * BAY_WIDTH + CORE_WIDTH) / 2
export const BACK_Z = -4.5
export const FRONT_Z = 3.9
/** Glass fronts of the rooms; the corridor runs in front of them. */
export const ROOM_FRONT_Z = 1.5
/** Front of the lift shafts. */
export const CORE_BACK = -2.4
export const FLOOR_HEIGHT = 4
export const SLAB = 0.3
export const CEILING = FLOOR_HEIGHT - SLAB
/** Height of the plaster base of a partition; glass above. */
export const PARTITION_BASE = 1.1
export const WALL_THICKNESS = 0.12
export const DOOR_WIDTH = 1.3
export const DESK_SIZE = { w: 1.1, d: 0.66 }
export const DESKS_PER_ROOM = 8
/** Depth of the planter that runs along the open front of every upper floor. */
export const FRONT_PLANTER = 0.45
/** Upper floors hold three departments each, and one shared area. */
const DEPARTMENTS_PER_FLOOR = 3
const MIN_UPPER_FLOORS = 2

// Two pairs of desks with an aisle in the middle, in two rows.
const DESK_X = [-2.4, -1.3, 1.3, 2.4]
const DESK_ROW_Z = [BACK_Z + 1.9, BACK_Z + 4.1]
const SEAT_BEHIND = 0.55
const VISITOR_AHEAD = 0.75

/** Lower floors first: sales by the entrance, management at the top, the rest in between. */
const FLOOR_RANK: Record<string, number> = { ven: 0, dev: 1, sis: 2, mkt: 3, rrhh: 4, fin: 5, leg: 6, dir: 9 }
const UNKNOWN_RANK = 7
/** The shared area of each upper floor, in turn. */
const FLOOR_AMENITIES: AmenityKind[] = ['leisure', 'lounge', 'boardroom', 'gym']
/** What fills the bays left over on the top floor. */
const FILLERS: AmenityKind[] = ['boardroom', 'gym', 'meeting', 'lounge', 'leisure']
const ENCLOSED = new Set<AmenityKind>(['boardroom', 'meeting'])

const rect = (x0: number, z0: number, x1: number, z1: number): Rect => ({
  x0: Math.min(x0, x1),
  z0: Math.min(z0, z1),
  x1: Math.max(x0, x1),
  z1: Math.max(z0, z1),
})

/** Left edge of a bay: two bays left of the lift core, two right of it. */
export function bayX0(bay: number): number {
  return bay < 2 ? -HALF_WIDTH + bay * BAY_WIDTH : CORE_WIDTH / 2 + (bay - 2) * BAY_WIDTH
}

export function bayCentre(bay: number): number {
  return bayX0(bay) + BAY_WIDTH / 2
}

/** Height of a floor's surface. */
export function levelY(level: number): number {
  return level * FLOOR_HEIGHT
}

/** Short name of a floor, as on the lift panels. */
export function floorLabel(building: Building, level: number): string {
  if (building.floors[level]?.roof) return 'Azotea'
  return level === 0 ? 'PB' : `P${level}`
}

/** Horizontal (along x) or vertical (along z) wall, optionally with door gaps. */
function wallLine(walls: Wall[], axis: 'x' | 'z', fixed: number, from: number, to: number, kind: WallKind, gaps: [number, number][] = []) {
  const t = WALL_THICKNESS / 2
  const piece = (a: number, b: number) => walls.push({ ...(axis === 'x' ? rect(a, fixed - t, b, fixed + t) : rect(fixed - t, a, fixed + t, b)), kind })
  let cursor = from
  for (const [g0, g1] of gaps.filter(([a, b]) => b > from && a < to).sort((a, b) => a[0] - b[0])) {
    if (g0 > cursor) piece(cursor, g0)
    cursor = Math.max(cursor, g1)
  }
  if (to > cursor) piece(cursor, to)
}

/** Furniture corners of a room centred at cx: clear of the desks, the aisle and the visitor spots. */
function decorSlots(cx: number): Record<DecorSlot, Rect> {
  return {
    backLeft: rect(cx - 3.5, BACK_Z + 0.06, cx - 1.9, BACK_Z + 0.55),
    backRight: rect(cx + 1.9, BACK_Z + 0.06, cx + 3.5, BACK_Z + 0.55),
    backCenter: rect(cx - 1.3, BACK_Z + 0.06, cx + 1.3, BACK_Z + 0.45),
    frontLeft: rect(cx - 3.5, 0.85, cx - 1.95, ROOM_FRONT_Z - 0.12),
    frontRight: rect(cx + 1.95, 0.85, cx + 3.5, ROOM_FRONT_Z - 0.12),
  }
}

type RoomUse = { department: DepartmentPlan; index: number }
type BayUse = RoomUse | { amenity: AmenityKind }

const isRoom = (u: BayUse | undefined): u is RoomUse => !!u && 'department' in u
const amenityOf = (u: BayUse | undefined) => (u && 'amenity' in u ? u.amenity : undefined)
const isEnclosed = (u: BayUse | undefined) => isRoom(u) || ENCLOSED.has(amenityOf(u) as AmenityKind)

/** Which department or shared area goes in each bay of each floor below the roof. */
function planFloors(departments: DepartmentPlan[]): BayUse[][] {
  const order = departments
    .map((department, index) => ({ department, index }))
    .sort((a, b) => (FLOOR_RANK[a.department.id] ?? UNKNOWN_RANK) - (FLOOR_RANK[b.department.id] ?? UNKNOWN_RANK) || a.index - b.index)
  const [first, ...rest] = order
  // Ground floor: the lobby across the two left bays, the café and the first department.
  const ground: BayUse[] = [{ amenity: 'lobby' }, { amenity: 'lobby' }, { amenity: 'cafe' }, first ?? { amenity: 'meeting' }]
  const upper = Math.max(MIN_UPPER_FLOORS, Math.ceil(rest.length / DEPARTMENTS_PER_FLOOR))
  const used = new Set<AmenityKind>(['lobby', 'cafe'])
  const floors: BayUse[][] = [ground]
  let next = 0
  for (let f = 1; f <= upper; f++) {
    // The shared area alternates sides so the floors do not stack identically.
    const amenityBay = f % 2 === 1 ? 1 : 2
    const amenity = FLOOR_AMENITIES[(f - 1) % FLOOR_AMENITIES.length]
    used.add(amenity)
    const uses: BayUse[] = []
    for (const bay of [0, 1, 2, 3]) {
      if (bay === amenityBay) {
        uses.push({ amenity })
        continue
      }
      const d = rest[next]
      if (d) {
        uses.push(d)
        next++
      } else {
        const filler = FILLERS.find((k) => !used.has(k)) ?? FILLERS[(f + bay) % FILLERS.length]
        used.add(filler)
        uses.push({ amenity: filler })
      }
    }
    floors.push(uses)
  }
  return floors
}

export function layoutBuilding(departments: DepartmentPlan[]): Building {
  const plan = planFloors(departments)
  const roofLevel = plan.length
  const W = HALF_WIDTH
  const floors: FloorPlan[] = []
  const rooms: RoomLayout[] = []
  const amenities: Amenity[] = []
  const desks: Record<string, Desk> = {}
  const freeDesks: Building['freeDesks'] = []
  const spots: Spot[] = []

  plan.forEach((uses, level) => {
    const walls: Wall[] = []
    const obstacles: Rect[] = [rect(-CORE_WIDTH / 2, BACK_Z, CORE_WIDTH / 2, CORE_BACK)]
    // Upper floors open onto the street behind a balustrade, with a planter along it.
    if (level > 0) obstacles.push(rect(-W, FRONT_Z - FRONT_PLANTER, W, FRONT_Z))
    floors.push({ level, roof: false, walls, obstacles })

    // The lift core: solid walls along the shafts; plaster-and-glass partitions between the bays.
    for (const side of [-1, 1]) wallLine(walls, 'z', (side * CORE_WIDTH) / 2, BACK_Z, CORE_BACK, 'solid')
    if (!(amenityOf(uses[0]) === 'lobby' && amenityOf(uses[1]) === 'lobby')) wallLine(walls, 'z', bayX0(1), BACK_Z, ROOM_FRONT_Z, 'partition')
    wallLine(walls, 'z', bayX0(3), BACK_Z, ROOM_FRONT_Z, 'partition')
    if (isEnclosed(uses[1])) wallLine(walls, 'z', -CORE_WIDTH / 2, CORE_BACK, ROOM_FRONT_Z, 'partition')
    if (isEnclosed(uses[2])) wallLine(walls, 'z', CORE_WIDTH / 2, CORE_BACK, ROOM_FRONT_Z, 'partition')

    uses.forEach((use, bay) => {
      const cx = bayCentre(bay)
      const x0 = bayX0(bay)
      const bounds = rect(x0, BACK_Z, x0 + BAY_WIDTH, ROOM_FRONT_Z)
      if (isEnclosed(use)) wallLine(walls, 'x', ROOM_FRONT_Z, x0, x0 + BAY_WIDTH, 'glass', [[cx - DOOR_WIDTH / 2, cx + DOOR_WIDTH / 2]])
      if (!isRoom(use)) {
        if (use.amenity === 'lobby') {
          if (bay === 0) {
            amenities.push({ kind: 'lobby', floor: level, bounds: rect(bayX0(0), BACK_Z, bayX0(1) + BAY_WIDTH, ROOM_FRONT_Z), enclosed: false })
            furnishAmenity('lobby', bayX0(1), level, spots, obstacles)
          }
          return
        }
        amenities.push({ kind: use.amenity, floor: level, bounds, enclosed: ENCLOSED.has(use.amenity) })
        furnishAmenity(use.amenity, cx, level, spots, obstacles)
        return
      }
      const { department, index } = use
      const decor = decorSlots(cx)
      obstacles.push(...Object.values(decor))
      rooms.push({ departmentId: department.id, index, floor: level, bay, bounds, door: { x: cx, z: ROOM_FRONT_Z }, decor })
      const live = department.agents.filter((a) => a.kind !== 'PLANNED')
      const planned = department.agents.length - live.length
      const slots = DESK_ROW_Z.flatMap((z) => DESK_X.map((dx) => ({ x: cx + dx, z })))
      live.slice(0, DESKS_PER_ROOM).forEach((agent, k) => {
        const { x, z } = slots[k]
        desks[agent.id] = {
          agentId: agent.id,
          departmentId: department.id,
          floor: level,
          x,
          z,
          seat: { x, z: z - SEAT_BEHIND, floor: level, yaw: 0 },
          visitor: { x, z: z + VISITOR_AHEAD, floor: level, yaw: Math.PI },
        }
      })
      // Agents beyond eight share the room standing along the aisle.
      live.slice(DESKS_PER_ROOM).forEach((agent, k) => {
        const x = cx + (k % 2 ? 0.45 : -0.45)
        const z = BACK_Z + 1.2 + Math.floor(k / 2) * 0.8
        const yaw = k % 2 ? -Math.PI / 2 : Math.PI / 2
        desks[agent.id] = {
          agentId: agent.id,
          departmentId: department.id,
          floor: level,
          x,
          z,
          seat: { x, z, floor: level, yaw },
          visitor: { x: cx + (k % 2 ? -0.2 : 0.2), z, floor: level, yaw: yaw + Math.PI },
        }
      })
      const used = Math.min(live.length, DESKS_PER_ROOM)
      const shown = Math.min(DESKS_PER_ROOM, used + planned)
      for (let k = used; k < shown; k++) freeDesks.push({ departmentId: department.id, floor: level, ...slots[k] })
      for (let k = 0; k < shown; k++) {
        const { x, z } = slots[k]
        obstacles.push(rect(x - DESK_SIZE.w / 2, z - DESK_SIZE.d / 2, x + DESK_SIZE.w / 2, z + DESK_SIZE.d / 2))
      }
    })
  })

  // The roof: an open terrace around the lift housing.
  const roofObstacles: Rect[] = [rect(-CORE_WIDTH / 2, BACK_Z, CORE_WIDTH / 2, CORE_BACK)]
  floors.push({ level: roofLevel, roof: true, walls: [], obstacles: roofObstacles })
  amenities.push({ kind: 'terrace', floor: roofLevel, bounds: rect(-W, BACK_Z, W, FRONT_Z), enclosed: false })
  furnishAmenity('terrace', 0, roofLevel, spots, roofObstacles)

  return {
    bounds: rect(-W, BACK_Z, W, FRONT_Z),
    floors,
    rooms,
    amenities,
    desks,
    spots,
    elevators: [-1.5, 1.5].map((x, i) => ({ id: i ? 'B' : 'A', x, door: { x, z: CORE_BACK + 0.45 } })),
    freeDesks,
  }
}

/**
 * Break spots and furniture footprints of a shared area centred at cx. The scene draws the same
 * pieces at the same offsets (scene/world/amenities.ts).
 */
function furnishAmenity(kind: AmenityKind, cx: number, floor: number, spots: Spot[], obstacles: Rect[]) {
  let n = 0
  const spot = (k: SpotKind, x: number, z: number, yaw: number, sit: boolean) =>
    spots.push({ id: `${kind}${floor}-${k}-${n++}`, kind: k, amenity: kind, floor, x, z, yaw, sit })
  const block = (x0: number, z0: number, x1: number, z1: number) => obstacles.push(rect(x0, z0, x1, z1))
  const B = BACK_Z
  const Q = Math.PI / 2

  switch (kind) {
    case 'lobby': {
      // cx is the middle of the two lobby bays. Reception desk, a waiting area, a tree, a directory.
      block(cx - 1.6, -2.3, cx + 1.6, -1.4)
      const sx = cx - 4.4
      block(sx - 1.6, -3.95, sx + 1.6, -3.6)
      block(sx - 0.6, -2.45, sx + 0.6, -1.75)
      for (const dx of [-0.9, 0, 0.9]) spot('sofa', sx + dx, -3.3, 0, true)
      spot('armchair', sx - 2.05, -2.1, Q, true)
      spot('armchair', sx + 2.05, -2.1, -Q, true)
      block(cx + 4.2, -3.9, cx + 5.2, -2.9) // tree
      block(cx + 5.6, 0.25, cx + 6.2, 0.55) // directory
      break
    }
    case 'cafe': {
      block(cx - 3.4, B, cx - 0.7, B + 0.8)
      for (const dx of [-3.0, -2.05, -1.1]) spot('counter', cx + dx, B + 1.35, Math.PI, false)
      block(cx - 0.45, B, cx + 0.45, B + 0.85) // display fridge
      for (const [tx, tz] of [[cx - 2.1, -1.5], [cx + 0.4, -1.5], [cx + 2.5, -2.9]]) {
        block(tx - 0.45, tz - 0.45, tx + 0.45, tz + 0.45)
        spot('bistro', tx, tz - 0.8, 0, true)
        spot('bistro', tx, tz + 0.8, Math.PI, true)
      }
      block(cx + 2.2, 0.48, cx + 2.64, 0.92) // water cooler
      spot('cooler', cx + 1.82, 0.7, Q, false)
      spot('cooler', cx + 3.02, 0.7, -Q, false)
      break
    }
    case 'leisure': {
      for (const x of [cx + 1.9, cx + 2.8]) {
        block(x - 0.42, B, x + 0.42, B + 0.8)
        spot('arcade', x, B + 1.4, Math.PI, false)
      }
      const gx = cx - 1.7
      const gz = -2.9
      block(gx - 0.55, gz - 0.55, gx + 0.55, gz + 0.55)
      spot('beanbag', gx - 1.15, gz + 0.35, Q + 0.3, true)
      spot('beanbag', gx + 1.15, gz + 0.35, -Q - 0.3, true)
      spot('beanbag', gx, gz - 1.15, 0, true)
      // Ping-pong table along x, a player at each end.
      block(cx - 0.55, -1.2, cx + 1.95, 0.2)
      spot('pingpong', cx - 1.15, -0.5, Q, false)
      spot('pingpong', cx + 2.55, -0.5, -Q, false)
      block(cx - 3.54, -1.3, cx - 3.1, 0.3)
      spot('bench', cx - 2.85, -0.9, Q, true)
      spot('bench', cx - 2.85, -0.1, Q, true)
      break
    }
    case 'lounge': {
      const lx = cx - 0.9
      const lz = -3.25
      block(lx - 1.6, lz - 0.65, lx + 1.6, lz - 0.3)
      block(lx - 0.6, lz + 0.75, lx + 0.6, lz + 1.55)
      for (const dx of [-1, 0, 1]) spot('sofa', lx + dx, lz, 0, true)
      spot('armchair', lx - 2.05, lz + 1.15, Q, true)
      spot('armchair', lx + 2.05, lz + 1.15, -Q, true)
      // Window seat and a bookcase.
      block(cx + 1.9, B, cx + 3.54, B + 0.2)
      spot('bench', cx + 2.3, B + 0.5, 0, true)
      spot('bench', cx + 3.1, B + 0.5, 0, true)
      block(cx + 3.2, -1.6, cx + 3.54, 0)
      break
    }
    case 'boardroom': {
      block(cx - 2.1, -2.3, cx + 2.1, -0.9)
      for (const dx of [-1.4, 0, 1.4]) {
        spot('meeting', cx + dx, -2.65, 0, true)
        spot('meeting', cx + dx, -0.55, Math.PI, true)
      }
      spot('meeting', cx - 2.65, -1.6, Q, true)
      spot('meeting', cx + 2.65, -1.6, -Q, true)
      block(cx - 1.2, B, cx + 1.2, B + 0.45) // credenza under the screen
      block(cx - 3.5, B, cx - 2.9, B + 0.6)
      block(cx + 2.9, B, cx + 3.5, B + 0.6)
      break
    }
    case 'meeting': {
      const tx = cx - 1.2
      const tz = -1.8
      block(tx - 0.6, tz - 0.6, tx + 0.6, tz + 0.6)
      spot('meeting', tx, tz - 0.95, 0, true)
      spot('meeting', tx, tz + 0.95, Math.PI, true)
      spot('meeting', tx - 0.95, tz, Q, true)
      spot('meeting', tx + 0.95, tz, -Q, true)
      block(cx + 2.15, -3.75, cx + 2.55, -3.35) // side table
      spot('armchair', cx + 1.7, -3.5, 0, true)
      spot('armchair', cx + 3.0, -3.5, 0, true)
      break
    }
    case 'gym': {
      for (const x of [cx - 2.4, cx - 1.1]) {
        block(x - 0.4, B, x + 0.4, B + 0.55) // treadmill console
        spot('treadmill', x, -3.3, 0, false)
      }
      for (const x of [cx + 0.6, cx + 1.9, cx + 3.1]) spot('mat', x, -1.6, 0, false)
      block(cx + 1.0, B, cx + 3.4, B + 0.45) // dumbbell rack
      break
    }
    case 'terrace': {
      // Left: sun deck with loungers and bistro tables. Right: a garden with a pergola. Front: the view.
      for (const x of [-15.8, -14.6, -12.0, -10.8]) spot('deckchair', x, 0.9, 0, true)
      for (const x of [-15.2, -11.4]) block(x - 0.2, 0.3, x + 0.2, 0.7)
      block(-17.3, B, -8.6, B + 0.55) // planters along the back
      for (const tx of [-7.6, -5.3]) {
        block(tx - 0.45, -3.05, tx + 0.45, -2.15)
        spot('bistro', tx, -3.4, 0, true)
        spot('bistro', tx, -1.8, Math.PI, true)
      }
      block(4.0, -4.3, 7.0, -3.3) // vegetable beds
      block(8.0, -4.3, 11.0, -3.3)
      block(12.6, B, 15.4, B + 0.45) // pergola bench
      spot('bench', 13.3, -3.75, 0, true)
      spot('bench', 14.7, -3.75, 0, true)
      block(15.7, B, 17.3, -3.6) // air conditioning
      for (const x of [5.0, 8.5, 12.0]) spot('rail', x, 3.35, 0, false)
      break
    }
  }
}

/** Stable key of what the layout depends on: rebuild only when it changes. */
export function layoutKey(departments: DepartmentPlan[]): string {
  return departments.map((d) => `${d.id}:${d.agents.map((a) => (a.kind === 'PLANNED' ? `~${a.id}` : a.id)).join(',')}`).join('|')
}

export function roomOf(building: Building, departmentId: string): RoomLayout | undefined {
  return building.rooms.find((r) => r.departmentId === departmentId)
}
