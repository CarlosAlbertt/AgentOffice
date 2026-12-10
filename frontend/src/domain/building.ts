// Floor plan of the office building. Pure data: the scene draws it, the navigation grid walks it.
//
//   z = -7.5  ┌───────┬───────┬──────────────────┬───────┬───────┐  tall outer wall, windows
//             │ dept 1│ dept 2│ Cafetería │ Ocio │ dept 3│ dept 4│
//   z = -1.5  ├──┤ ├──┴──┤ ├──┤           ·      ├──┤ ├──┴──┤ ├──┤
//             │            pasillo (corridor) through the plaza  │
//   z =  1.5  ├──┤ ├──┬──┤ ├──┤           ·      ├──┤ ├──┬──┤ ├──┤
//             │ dept 5│ dept 6│ Descanso│Ping-pong│ dept 7│ dept 8│
//   z =  7.5  └───────┴───────┴──────────────────┴───────┴───────┘  low front wall: camera side
//
// The shared areas sit in a plaza in the middle, where the overview camera looks, so breaks and
// visits happen in plain sight. x grows to the right, z towards the camera; a yaw of 0 faces +z.

export interface Point {
  x: number
  z: number
}

/** Where someone stands or sits, and which way they face. */
export interface Seat extends Point {
  yaw: number
}

/** Axis-aligned rectangle on the floor. */
export interface Rect {
  x0: number
  z0: number
  x1: number
  z1: number
}

export interface Wall extends Rect {
  height: number
}

export interface Desk {
  agentId: string
  departmentId: string
  /** Centre of the desk top. */
  x: number
  z: number
  /** The agent's chair, behind the desk, facing the camera. */
  seat: Seat
  /** Where a colleague stands to talk to the agent, across the desk. */
  visitor: Seat
}

export type RoomRow = 'back' | 'front'

/**
 * Corners kept free of desks for each department's own furniture. "back" is the wall away from the
 * camera (tall pieces fit), "front" the side nearest the camera (low pieces only). backCenter, under
 * the window, exists only in back-row rooms: in front-row rooms that is where the door is.
 */
export type DecorSlot = 'backLeft' | 'backRight' | 'backCenter' | 'frontLeft' | 'frontRight'

export interface RoomLayout {
  departmentId: string
  index: number
  row: RoomRow
  bounds: Rect
  /** Middle of the doorway, on the corridor side. */
  door: Point
  /** Name sign, always facing the camera. */
  sign: Point
  decor: Partial<Record<DecorSlot, Rect>>
}

export type SpotKind = 'counter' | 'bistro' | 'cooler' | 'sofa' | 'armchair' | 'arcade' | 'beanbag' | 'pingpong' | 'bench'
export type AreaId = 'cafe' | 'lounge' | 'leisure' | 'pingpong'

/** A place to spend a break. */
export interface Spot extends Seat {
  id: string
  kind: SpotKind
  area: AreaId
  sit: boolean
}

export interface Building {
  bounds: Rect
  corridor: Rect
  areas: Record<AreaId, Rect>
  rooms: RoomLayout[]
  desks: Record<string, Desk>
  spots: Spot[]
  walls: Wall[]
  /** Furniture footprints that block walking (desks, counters, tables). */
  obstacles: Rect[]
  /** Planned agents get no desk yet; their department shows the free chairs. */
  freeDesks: { departmentId: string; x: number; z: number }[]
}

export interface DepartmentPlan {
  id: string
  agents: { id: string; kind: string }[]
}

export const ROOM_WIDTH = 6.4
export const HALF_DEPTH = 7.5
export const CORRIDOR_HALF = 1.5
/** Width of the shared plaza in the middle of the building. */
export const PLAZA_WIDTH = 10
export const OUTER_WALL_HEIGHT = 3
export const PARTITION_HEIGHT = 1.1
export const FRONT_WALL_HEIGHT = 0.45
export const WALL_THICKNESS = 0.12
export const DOOR_WIDTH = 1.3
export const DESK_SIZE = { w: 1.1, d: 0.66 }
export const DESKS_PER_ROOM = 8

// Two pairs of desks with an aisle in the middle, in two rows.
const DESK_X = [-2.3, -1.15, 1.15, 2.3]
const DESK_ROW_Z = [2.0, 4.2]
const SEAT_BEHIND = 0.55
const VISITOR_AHEAD = 0.75

const rect = (x0: number, z0: number, x1: number, z1: number): Rect => ({
  x0: Math.min(x0, x1),
  z0: Math.min(z0, z1),
  x1: Math.max(x0, x1),
  z1: Math.max(z0, z1),
})

/** Horizontal (along x) or vertical (along z) wall, optionally with door gaps. */
function wallLine(
  walls: Wall[],
  axis: 'x' | 'z',
  fixed: number,
  from: number,
  to: number,
  height: number,
  gaps: [number, number][] = [],
) {
  const t = WALL_THICKNESS / 2
  let cursor = from
  for (const [g0, g1] of gaps.filter(([a, b]) => b > from && a < to).sort((a, b) => a[0] - b[0])) {
    if (g0 > cursor) {
      walls.push({ ...(axis === 'x' ? rect(cursor, fixed - t, g0, fixed + t) : rect(fixed - t, cursor, fixed + t, g0)), height })
    }
    cursor = Math.max(cursor, g1)
  }
  if (to > cursor) {
    walls.push({ ...(axis === 'x' ? rect(cursor, fixed - t, to, fixed + t) : rect(fixed - t, cursor, fixed + t, to)), height })
  }
}

/** Columns of rooms: at least four so the building keeps its shape, more if there are many departments. */
/** Furniture corners of a room centred at cx: clear of the desks, the aisle and the visitor spots. */
function decorSlots(cx: number, row: RoomRow): Partial<Record<DecorSlot, Rect>> {
  const H = HALF_DEPTH
  const C = CORRIDOR_HALF
  const L: [number, number] = [cx - 3.1, cx - 1.55]
  const R: [number, number] = [cx + 1.55, cx + 3.1]
  if (row === 'back') {
    return {
      backLeft: rect(L[0], -H + 0.06, L[1], -H + 0.55),
      backRight: rect(R[0], -H + 0.06, R[1], -H + 0.55),
      backCenter: rect(cx - 1.2, -H + 0.06, cx + 1.2, -H + 0.45),
      frontLeft: rect(L[0], -C - 0.7, L[1] - 0.05, -C - 0.12),
      frontRight: rect(R[0] + 0.05, -C - 0.7, R[1], -C - 0.12),
    }
  }
  return {
    backLeft: rect(L[0], C + 0.12, L[1], C + 0.7),
    backRight: rect(R[0], C + 0.12, R[1], C + 0.7),
    frontLeft: rect(L[0], H - 0.7, L[1], H - 0.12),
    frontRight: rect(R[0], H - 0.7, R[1], H - 0.12),
  }
}

export function columnsFor(departmentCount: number): number {
  return Math.max(4, Math.ceil(departmentCount / 2))
}

/** Left edge of room column `col`: columns fill the left block, then the right block. */
function columnX(col: number, cols: number): number {
  const left = Math.ceil(cols / 2)
  const P = PLAZA_WIDTH / 2
  return col < left ? -P - (left - col) * ROOM_WIDTH : P + (col - left) * ROOM_WIDTH
}

export function layoutBuilding(departments: DepartmentPlan[]): Building {
  const cols = columnsFor(departments.length)
  const left = Math.ceil(cols / 2)
  const P = PLAZA_WIDTH / 2
  const west = columnX(0, cols)
  const east = P + (cols - left) * ROOM_WIDTH
  const H = HALF_DEPTH
  const C = CORRIDOR_HALF

  const walls: Wall[] = []
  const obstacles: Rect[] = []
  const rooms: RoomLayout[] = []
  const desks: Record<string, Desk> = {}
  const freeDesks: Building['freeDesks'] = []

  // Shell: tall back and side walls, a low front wall so the camera sees in.
  wallLine(walls, 'x', -H, west, east, OUTER_WALL_HEIGHT)
  wallLine(walls, 'z', west, -H, H, OUTER_WALL_HEIGHT)
  wallLine(walls, 'z', east, -H, H, OUTER_WALL_HEIGHT)
  wallLine(walls, 'x', H, west, east, FRONT_WALL_HEIGHT)

  // Rooms: back row first, then front row, left to right.
  const doorGaps: Record<RoomRow, [number, number][]> = { back: [], front: [] }
  for (let i = 0; i < cols * 2; i++) {
    const row: RoomRow = i < cols ? 'back' : 'front'
    const col = i % cols
    const cx = columnX(col, cols) + ROOM_WIDTH / 2
    const bounds = row === 'back' ? rect(cx - ROOM_WIDTH / 2, -H, cx + ROOM_WIDTH / 2, -C) : rect(cx - ROOM_WIDTH / 2, C, cx + ROOM_WIDTH / 2, H)
    doorGaps[row].push([cx - DOOR_WIDTH / 2, cx + DOOR_WIDTH / 2])
    const department = departments[i]
    if (!department) continue
    const door = { x: cx, z: row === 'back' ? -C : C }
    // Back-row signs hang over the corridor wall; front-row signs sit on the front wall.
    const sign = row === 'back' ? { x: cx - 1.9, z: -C } : { x: cx, z: H }
    const decor = decorSlots(cx, row)
    obstacles.push(...Object.values(decor))
    rooms.push({ departmentId: department.id, index: i, row, bounds, door, sign, decor })

    // Desks: rows counted from the room's back edge (the outer wall or the corridor).
    const z0 = bounds.z0
    const live = department.agents.filter((a) => a.kind !== 'PLANNED')
    const planned = department.agents.length - live.length
    const slots = DESK_ROW_Z.flatMap((dz) => DESK_X.map((dx) => ({ x: cx + dx, z: z0 + dz })))
    live.slice(0, DESKS_PER_ROOM).forEach((agent, k) => {
      const { x, z } = slots[k]
      desks[agent.id] = {
        agentId: agent.id,
        departmentId: department.id,
        x,
        z,
        seat: { x, z: z - SEAT_BEHIND, yaw: 0 },
        visitor: { x, z: z + VISITOR_AHEAD, yaw: Math.PI },
      }
    })
    // Agents beyond eight share the room standing by the side wall.
    live.slice(DESKS_PER_ROOM).forEach((agent, k) => {
      const x = cx + (k % 2 ? 1 : -1) * (ROOM_WIDTH / 2 - 0.45)
      const z = z0 + 1 + Math.floor(k / 2) * 0.9
      desks[agent.id] = { agentId: agent.id, departmentId: department.id, x, z, seat: { x, z, yaw: k % 2 ? -Math.PI / 2 : Math.PI / 2 }, visitor: { x: cx, z, yaw: 0 } }
    })
    const used = Math.min(live.length, DESKS_PER_ROOM)
    for (let k = used; k < Math.min(DESKS_PER_ROOM, used + planned); k++) freeDesks.push({ departmentId: department.id, ...slots[k] })
    for (let k = 0; k < Math.min(DESKS_PER_ROOM, used + planned); k++) {
      const { x, z } = slots[k]
      obstacles.push(rect(x - DESK_SIZE.w / 2, z - DESK_SIZE.d / 2, x + DESK_SIZE.w / 2, z + DESK_SIZE.d / 2))
    }
  }
  // Corridor walls of each block of rooms, and the partitions between rooms. The plaza stays open.
  for (const [from, to] of [[west, -P], [P, east]]) {
    wallLine(walls, 'x', -C, from, to, PARTITION_HEIGHT, doorGaps.back)
    wallLine(walls, 'x', C, from, to, PARTITION_HEIGHT, doorGaps.front)
  }
  for (let col = 1; col <= cols; col++) {
    const x = col === left ? -P : col === cols ? null : columnX(col, cols)
    for (const at of col === left ? [-P, P] : x === null ? [] : [x]) {
      wallLine(walls, 'z', at, -H, -C, PARTITION_HEIGHT)
      wallLine(walls, 'z', at, C, H, PARTITION_HEIGHT)
    }
  }

  const areas: Record<AreaId, Rect> = {
    cafe: rect(-P, -H, 0.5, -C),
    leisure: rect(0.5, -H, P, -C),
    lounge: rect(-P, C, 0.5, H),
    pingpong: rect(0.5, C, P, H),
  }
  const spots: Spot[] = []
  const spot = (id: string, kind: SpotKind, area: AreaId, x: number, z: number, yaw: number, sit: boolean) =>
    spots.push({ id, kind, area, x, z, yaw, sit })

  // Café: a counter against the back wall, a fridge, two bistro tables, a water cooler by the corridor.
  obstacles.push(rect(-P + 0.3, -H, -1.2, -H + 0.8))
  obstacles.push(rect(-0.95, -H, -0.05, -H + 0.85)) // fridge
  for (const [i, x] of [-4.0, -3.0, -2.0].entries()) spot(`counter-${i}`, 'counter', 'cafe', x, -H + 1.35, Math.PI, false)
  for (const [t, tx] of [-3.6, -1.3].entries()) {
    const tz = -4.3
    obstacles.push(rect(tx - 0.45, tz - 0.45, tx + 0.45, tz + 0.45))
    spot(`bistro-${t}a`, 'bistro', 'cafe', tx, tz - 0.8, 0, true)
    spot(`bistro-${t}b`, 'bistro', 'cafe', tx, tz + 0.8, Math.PI, true)
  }
  const cooler = { x: -0.1, z: -2.35 }
  obstacles.push(rect(cooler.x - 0.22, cooler.z - 0.22, cooler.x + 0.22, cooler.z + 0.22))
  spot('cooler-a', 'cooler', 'cafe', cooler.x - 0.6, cooler.z, Math.PI / 2, false)
  spot('cooler-b', 'cooler', 'cafe', cooler.x + 0.6, cooler.z, -Math.PI / 2, false)

  // Games: two arcade cabinets against the back wall and beanbags round a low table.
  for (const [i, x] of [3.55, 4.45].entries()) {
    obstacles.push(rect(x - 0.42, -H, x + 0.42, -H + 0.8))
    spot(`arcade-${i}`, 'arcade', 'leisure', x, -H + 1.4, Math.PI, false)
  }
  const games = { x: 2.6, z: -4.1 }
  obstacles.push(rect(games.x - 0.55, games.z - 0.55, games.x + 0.55, games.z + 0.55))
  spot('beanbag-a', 'beanbag', 'leisure', games.x - 1.15, games.z + 0.35, Math.PI / 2 + 0.3, true)
  spot('beanbag-b', 'beanbag', 'leisure', games.x + 1.15, games.z + 0.35, -Math.PI / 2 - 0.3, true)
  spot('beanbag-c', 'beanbag', 'leisure', games.x, games.z - 1.15, 0, true)

  // Lounge: a sofa facing the camera, a coffee table and two armchairs.
  const lounge = { x: -2.35, z: 2.75 }
  obstacles.push(rect(lounge.x - 1.6, lounge.z - 0.65, lounge.x + 1.6, lounge.z - 0.3)) // sofa back
  obstacles.push(rect(lounge.x - 0.6, lounge.z + 0.75, lounge.x + 0.6, lounge.z + 1.55)) // coffee table
  for (const [i, dx] of [-1, 0, 1].entries()) spot(`sofa-${i}`, 'sofa', 'lounge', lounge.x + dx, lounge.z, 0, true)
  spot('armchair-w', 'armchair', 'lounge', lounge.x - 2.05, lounge.z + 1.15, Math.PI / 2, true)
  spot('armchair-e', 'armchair', 'lounge', lounge.x + 2.05, lounge.z + 1.15, -Math.PI / 2, true)

  // Ping-pong: the table runs along z, one player at each end, a bench for whoever watches.
  const pp = { x: 2.8, z: 4.4 }
  obstacles.push(rect(pp.x - 0.7, pp.z - 1.25, pp.x + 0.7, pp.z + 1.25))
  spot('pingpong-a', 'pingpong', 'pingpong', pp.x, pp.z - 1.85, 0, false)
  spot('pingpong-b', 'pingpong', 'pingpong', pp.x, pp.z + 1.85, Math.PI, false)
  obstacles.push(rect(P - 0.55, pp.z - 1.2, P, pp.z + 1.2))
  spot('bench-a', 'bench', 'pingpong', P - 0.75, pp.z - 0.5, -Math.PI / 2, true)
  spot('bench-b', 'bench', 'pingpong', P - 0.75, pp.z + 0.5, -Math.PI / 2, true)

  return {
    bounds: rect(west, -H, east, H),
    corridor: rect(west, -C, east, C),
    areas,
    rooms,
    desks,
    spots,
    walls,
    obstacles,
    freeDesks,
  }
}

/** Stable key of what the layout depends on: rebuild only when it changes. */
export function layoutKey(departments: DepartmentPlan[]): string {
  return departments.map((d) => `${d.id}:${d.agents.map((a) => (a.kind === 'PLANNED' ? `~${a.id}` : a.id)).join(',')}`).join('|')
}

export function roomOf(building: Building, departmentId: string): RoomLayout | undefined {
  return building.rooms.find((r) => r.departmentId === departmentId)
}
