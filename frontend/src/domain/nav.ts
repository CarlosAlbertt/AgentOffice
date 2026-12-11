import type { Building, Place, Point, Rect } from './building'

// Walkable grid over each floor and A* on it. Agents are points; walls and furniture are inflated
// by a body radius so paths keep clear of them. Paths are then pulled straight wherever the grid
// allows, so agents walk diagonally across a room instead of zig-zagging cell by cell. Between
// floors they take a lift: walk to its door, ride, step out on the other floor.

export const CELL = 0.25
const BODY = 0.2
const SQRT2 = Math.SQRT2

export class NavGrid {
  readonly cols: number
  readonly rows: number
  readonly x0: number
  readonly z0: number
  private readonly blocked: Uint8Array

  constructor(bounds: Rect, blockers: Rect[]) {
    this.x0 = bounds.x0
    this.z0 = bounds.z0
    this.cols = Math.ceil((bounds.x1 - bounds.x0) / CELL)
    this.rows = Math.ceil((bounds.z1 - bounds.z0) / CELL)
    this.blocked = new Uint8Array(this.cols * this.rows)
    for (const r of blockers) {
      const c0 = Math.max(0, Math.floor((r.x0 - BODY - this.x0) / CELL))
      const c1 = Math.min(this.cols - 1, Math.floor((r.x1 + BODY - this.x0) / CELL))
      const r0 = Math.max(0, Math.floor((r.z0 - BODY - this.z0) / CELL))
      const r1 = Math.min(this.rows - 1, Math.floor((r.z1 + BODY - this.z0) / CELL))
      for (let row = r0; row <= r1; row++) this.blocked.fill(1, row * this.cols + c0, row * this.cols + c1 + 1)
    }
    // The building's own edge.
    for (let c = 0; c < this.cols; c++) {
      this.blocked[c] = 1
      this.blocked[(this.rows - 1) * this.cols + c] = 1
    }
    for (let r = 0; r < this.rows; r++) {
      this.blocked[r * this.cols] = 1
      this.blocked[r * this.cols + this.cols - 1] = 1
    }
  }

  static forFloor(building: Building, level: number): NavGrid {
    const floor = building.floors[level]
    return new NavGrid(building.bounds, [...floor.walls, ...floor.obstacles])
  }

  cellOf(p: Point): number {
    const c = Math.min(this.cols - 1, Math.max(0, Math.floor((p.x - this.x0) / CELL)))
    const r = Math.min(this.rows - 1, Math.max(0, Math.floor((p.z - this.z0) / CELL)))
    return r * this.cols + c
  }

  centre(cell: number): Point {
    return { x: this.x0 + ((cell % this.cols) + 0.5) * CELL, z: this.z0 + (Math.floor(cell / this.cols) + 0.5) * CELL }
  }

  walkable(cell: number): boolean {
    return cell >= 0 && cell < this.blocked.length && this.blocked[cell] === 0
  }

  isWalkable(p: Point): boolean {
    return this.walkable(this.cellOf(p))
  }

  /** Nearest walkable cell, searching outwards ring by ring. Chairs sit close to desks, for example. */
  nearestWalkable(cell: number): number {
    if (this.walkable(cell)) return cell
    const c0 = cell % this.cols
    const r0 = Math.floor(cell / this.cols)
    for (let ring = 1; ring < 12; ring++) {
      let best = -1
      let bestD = Infinity
      for (let dr = -ring; dr <= ring; dr++) {
        for (let dc = -ring; dc <= ring; dc++) {
          if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue
          const r = r0 + dr
          const c = c0 + dc
          if (r < 0 || c < 0 || r >= this.rows || c >= this.cols) continue
          const k = r * this.cols + c
          const d = dr * dr + dc * dc
          if (this.walkable(k) && d < bestD) {
            best = k
            bestD = d
          }
        }
      }
      if (best >= 0) return best
    }
    return -1
  }

  /** Straight walk between two cells stays on walkable ground (supercover of the segment). */
  lineOfSight(a: number, b: number): boolean {
    let c = a % this.cols
    let r = Math.floor(a / this.cols)
    const c1 = b % this.cols
    const r1 = Math.floor(b / this.cols)
    const dc = Math.abs(c1 - c)
    const dr = Math.abs(r1 - r)
    const sc = c1 > c ? 1 : -1
    const sr = r1 > r ? 1 : -1
    let err = dc - dr
    for (let n = dc + dr; n > 0; n--) {
      const e2 = 2 * err
      // Moving diagonally would slip between two blocked cells: step through one of them instead.
      if (e2 > -dr && e2 < dc) {
        if (!this.walkable(r * this.cols + c + sc) || !this.walkable((r + sr) * this.cols + c)) return false
      }
      if (e2 > -dr) {
        err -= dr
        c += sc
      } else {
        err += dc
        r += sr
      }
      if (!this.walkable(r * this.cols + c)) return false
    }
    return true
  }

  /**
   * Shortest path from a to b as world points, ending exactly at b. Both ends snap to the nearest
   * walkable cell first. Returns null when b cannot be reached.
   */
  findPath(a: Point, b: Point): Point[] | null {
    const start = this.nearestWalkable(this.cellOf(a))
    const goal = this.nearestWalkable(this.cellOf(b))
    if (start < 0 || goal < 0) return null
    const cells = start === goal ? [start] : this.astar(start, goal)
    if (!cells) return null
    const smooth = this.pull(cells)
    const points = smooth.slice(1).map((c) => this.centre(c))
    points.pop()
    points.push({ x: b.x, z: b.z })
    return points
  }

  private astar(start: number, goal: number): number[] | null {
    const n = this.blocked.length
    const g = new Float32Array(n).fill(Infinity)
    const from = new Int32Array(n).fill(-1)
    const closed = new Uint8Array(n)
    const heap = new MinHeap()
    const gc = goal % this.cols
    const gr = Math.floor(goal / this.cols)
    const h = (cell: number) => {
      const dx = Math.abs((cell % this.cols) - gc)
      const dz = Math.abs(Math.floor(cell / this.cols) - gr)
      return Math.max(dx, dz) + (SQRT2 - 1) * Math.min(dx, dz)
    }
    g[start] = 0
    heap.push(start, h(start))
    while (heap.size > 0) {
      const cur = heap.pop()
      if (cur === goal) break
      if (closed[cur]) continue
      closed[cur] = 1
      const c = cur % this.cols
      const r = Math.floor(cur / this.cols)
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue
          const nc = c + dc
          const nr = r + dr
          if (nc < 0 || nr < 0 || nc >= this.cols || nr >= this.rows) continue
          const next = nr * this.cols + nc
          if (!this.walkable(next) || closed[next]) continue
          // No corner cutting: a diagonal needs both orthogonal neighbours free.
          if (dr && dc && (!this.walkable(r * this.cols + nc) || !this.walkable(nr * this.cols + c))) continue
          const cost = g[cur] + (dr && dc ? SQRT2 : 1)
          if (cost < g[next]) {
            g[next] = cost
            from[next] = cur
            heap.push(next, cost + h(next))
          }
        }
      }
    }
    if (from[goal] < 0) return null
    const cells: number[] = []
    for (let c = goal; c !== -1; c = from[c]) cells.push(c)
    return cells.reverse()
  }

  /** String pulling: keep only the corners the agent cannot see past. */
  private pull(cells: number[]): number[] {
    if (cells.length <= 2) return cells
    const out = [cells[0]]
    let anchor = 0
    for (let i = 2; i < cells.length; i++) {
      if (!this.lineOfSight(cells[anchor], cells[i])) {
        anchor = i - 1
        out.push(cells[anchor])
      }
    }
    out.push(cells[cells.length - 1])
    return out
  }
}

/** A corner of a route. A waypoint on another floor than the previous one is a lift ride. */
export type Waypoint = Place

/** Routes through the whole building: one grid per floor, lifts in between. */
export class BuildingNav {
  readonly grids: NavGrid[]
  private readonly building: Building

  constructor(building: Building) {
    this.building = building
    this.grids = building.floors.map((f) => NavGrid.forFloor(building, f.level))
  }

  /**
   * Route from a to b, ending exactly at b. Across floors: to the door of the handier lift, a ride
   * (a waypoint at the same door on b's floor), then on to b. Null when b cannot be reached.
   */
  route(a: Place, b: Place): Waypoint[] | null {
    const from = this.grids[a.floor]
    const to = this.grids[b.floor]
    if (!from || !to) return null
    if (a.floor === b.floor) return from.findPath(a, b)?.map((p) => ({ ...p, floor: a.floor })) ?? null
    const lift = this.building.elevators.reduce((best, e) => {
      const cost = (l: typeof e) => Math.hypot(l.door.x - a.x, l.door.z - a.z) + Math.hypot(l.door.x - b.x, l.door.z - b.z)
      return cost(e) < cost(best) ? e : best
    })
    const there = from.findPath(a, lift.door)
    const onwards = to.findPath(lift.door, b)
    if (!there || !onwards) return null
    return [
      ...there.map((p) => ({ ...p, floor: a.floor })),
      { x: lift.door.x, z: lift.door.z, floor: b.floor },
      ...onwards.map((p) => ({ ...p, floor: b.floor })),
    ]
  }
}

/** Binary heap of (cell, priority). Duplicates are fine: stale entries are skipped when popped. */
class MinHeap {
  private cells: number[] = []
  private keys: number[] = []

  get size() {
    return this.cells.length
  }

  push(cell: number, key: number) {
    const { cells, keys } = this
    let i = cells.length
    cells.push(cell)
    keys.push(key)
    while (i > 0) {
      const p = (i - 1) >> 1
      if (keys[p] <= key) break
      cells[i] = cells[p]
      keys[i] = keys[p]
      i = p
    }
    cells[i] = cell
    keys[i] = key
  }

  pop(): number {
    const { cells, keys } = this
    const top = cells[0]
    const lastCell = cells.pop() as number
    const lastKey = keys.pop() as number
    const n = cells.length
    if (n > 0) {
      let i = 0
      while (true) {
        const l = 2 * i + 1
        if (l >= n) break
        const r = l + 1
        const m = r < n && keys[r] < keys[l] ? r : l
        if (keys[m] >= lastKey) break
        cells[i] = cells[m]
        keys[i] = keys[m]
        i = m
      }
      cells[i] = lastCell
      keys[i] = lastKey
    }
    return top
  }
}

/** Length of a polyline starting at `from`. */
export function pathLength(from: Point, path: Point[]): number {
  let total = 0
  let prev = from
  for (const p of path) {
    total += Math.hypot(p.x - prev.x, p.z - prev.z)
    prev = p
  }
  return total
}
