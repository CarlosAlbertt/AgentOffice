import { describe, expect, it } from 'vitest'
import { type DepartmentPlan, type Rect, layoutBuilding, layoutKey } from './building'
import { NavGrid, pathLength } from './nav'
import { OfficeSim, VISIT_COOLDOWN, seeded } from './simulation'

const agents = (prefix: string, n: number, planned = 0) => [
  ...Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, kind: 'SUBAGENT' })),
  ...Array.from({ length: planned }, (_, i) => ({ id: `${prefix}p${i}`, kind: 'PLANNED' })),
]

const COMPANY: DepartmentPlan[] = [
  { id: 'dir', agents: agents('dir', 3) },
  { id: 'dev', agents: agents('dev', 7) },
  { id: 'sis', agents: agents('sis', 4, 1) },
  { id: 'fin', agents: agents('fin', 2, 1) },
  { id: 'mkt', agents: agents('mkt', 5) },
  { id: 'leg', agents: agents('leg', 2, 1) },
  { id: 'ven', agents: agents('ven', 1, 2) },
  { id: 'rrhh', agents: agents('rrhh', 2, 1) },
]

const inside = (p: { x: number; z: number }, r: Rect) => p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1
const E = 1e-9
const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 - E && b.x0 < a.x1 - E && a.z0 < b.z1 - E && b.z0 < a.z1 - E

describe('layoutBuilding', () => {
  const building = layoutBuilding(COMPANY)

  it('gives every department a room: four at the back, four at the front', () => {
    expect(building.rooms.map((r) => r.departmentId)).toEqual(COMPANY.map((d) => d.id))
    expect(building.rooms.filter((r) => r.row === 'back')).toHaveLength(4)
    for (const room of building.rooms) {
      for (const other of building.rooms) if (other !== room) expect(overlaps(room.bounds, other.bounds)).toBe(false)
    }
  })

  it('puts each live agent at a desk inside its own room, and none of the planned ones', () => {
    const live = COMPANY.flatMap((d) => d.agents.filter((a) => a.kind !== 'PLANNED'))
    expect(Object.keys(building.desks).sort()).toEqual(live.map((a) => a.id).sort())
    for (const desk of Object.values(building.desks)) {
      const room = building.rooms.find((r) => r.departmentId === desk.departmentId)
      expect(room && inside(desk.seat, room.bounds)).toBe(true)
      expect(room && inside(desk.visitor, room.bounds)).toBe(true)
    }
    expect(building.freeDesks.filter((d) => d.departmentId === 'ven')).toHaveLength(2)
  })

  it("keeps each room's furniture corners inside the room and clear of every desk", () => {
    const full = layoutBuilding([{ id: 'a', agents: agents('a', 8) }, { id: 'b', agents: agents('b', 8) }, { id: 'c', agents: agents('c', 8) }])
    for (const room of full.rooms) {
      const corners = Object.values(room.decor)
      expect(corners.length).toBe(room.row === 'back' ? 5 : 4)
      for (const c of corners) {
        expect(inside({ x: c.x0, z: c.z0 }, room.bounds) && inside({ x: c.x1, z: c.z1 }, room.bounds)).toBe(true)
        for (const d of Object.values(full.desks)) {
          const desk = { x0: d.x - 0.55, z0: d.z - 0.33, x1: d.x + 0.55, z1: d.z + 0.33 }
          expect(overlaps(c, desk)).toBe(false)
        }
      }
    }
    // A room with all eight desks taken is still fully reachable around its furniture.
    const nav = NavGrid.fromBuilding(full)
    const start = full.desks.a0.seat
    for (const d of Object.values(full.desks)) {
      expect(nav.findPath(start, d.seat)).not.toBeNull()
      expect(nav.findPath(start, d.visitor)).not.toBeNull()
    }
  })

  it('grows sideways when there are more than eight departments', () => {
    const many = Array.from({ length: 11 }, (_, i) => ({ id: `d${i}`, agents: agents(`d${i}-`, 1) }))
    const wide = layoutBuilding(many)
    expect(wide.rooms).toHaveLength(11)
    expect(wide.bounds.x1).toBeGreaterThan(building.bounds.x1)
  })

  it('changes its key only when departments or agents change', () => {
    expect(layoutKey(COMPANY)).toBe(layoutKey(structuredClone(COMPANY)))
    expect(layoutKey(COMPANY)).not.toBe(layoutKey([...COMPANY].reverse()))
  })
})

describe('NavGrid', () => {
  const building = layoutBuilding(COMPANY)
  const grid = NavGrid.fromBuilding(building)

  it('reaches every desk and every break spot from every desk', () => {
    const desks = Object.values(building.desks)
    const targets = [...desks.map((d) => d.seat), ...desks.map((d) => d.visitor), ...building.spots]
    const from = building.desks.dev0.seat
    for (const target of targets) {
      const path = grid.findPath(from, target)
      expect(path, `to ${target.x},${target.z}`).not.toBeNull()
      expect(path?.at(-1)).toEqual({ x: target.x, z: target.z })
    }
  })

  it('goes through the doors instead of through walls', () => {
    // Desks straight across the corridor: the line between them crosses two partitions.
    const a = building.desks.dir0.seat
    const b = building.desks.mkt0.seat
    const path = grid.findPath(a, b) ?? []
    const straight = Math.hypot(b.x - a.x, b.z - a.z)
    expect(pathLength(a, path)).toBeGreaterThan(straight + 1)
    // Sample the walk: every point between the corners stays off walls (seat ends excepted).
    let prev: { x: number; z: number } = a
    for (const p of path.slice(0, -1)) {
      for (let t = 0.1; t < 1; t += 0.1) {
        const q = { x: prev.x + (p.x - prev.x) * t, z: prev.z + (p.z - prev.z) * t }
        for (const w of building.walls) expect(inside(q, w)).toBe(false)
      }
      prev = p
    }
  })

  it('walks straight where nothing is in the way', () => {
    const c = building.corridor
    const path = grid.findPath({ x: c.x0 + 1, z: 0 }, { x: c.x1 - 1, z: 0 })
    expect(path).toEqual([{ x: c.x1 - 1, z: 0 }])
  })
})

describe('OfficeSim', () => {
  const building = layoutBuilding(COMPANY)
  const grid = NavGrid.fromBuilding(building)
  const roster = (status: Record<string, string> = {}) =>
    COMPANY.flatMap((d) => d.agents.map((a) => ({ id: a.id, departmentId: d.id, kind: a.kind, status: (status[a.id] ?? 'IDLE') as never })))
  const run = (sim: OfficeSim, seconds: number) => {
    for (let t = 0; t < seconds; t += 0.1) sim.step(0.1)
  }

  it('seats every live agent at its desk to begin with', () => {
    const sim = new OfficeSim(building, grid, seeded(1))
    sim.sync(roster())
    expect(sim.agents.size).toBe(Object.keys(building.desks).length)
    const a = sim.agents.get('dev3')
    expect(a && { x: a.x, z: a.z }).toEqual({ x: building.desks.dev3.seat.x, z: building.desks.dev3.seat.z })
  })

  it('keeps busy agents at work and lets free ones take breaks', () => {
    const sim = new OfficeSim(building, grid, seeded(2))
    sim.sync(roster({ dev0: 'WORKING', dev1: 'WAITING' }))
    run(sim, 40)
    expect(sim.agents.get('dev0')?.pose).toBe('type')
    expect(sim.agents.get('dev1')?.pose).toBe('wave')
    const away = [...sim.agents.values()].filter((a) => a.activity === 'break')
    expect(away.length).toBeGreaterThan(5)
    // Two agents never share a spot.
    const spots = away.map((a) => a.spotId)
    expect(new Set(spots).size).toBe(spots.length)
  })

  it('sends an agent on a break back to its desk when work arrives', () => {
    const sim = new OfficeSim(building, grid, seeded(3))
    sim.sync(roster())
    run(sim, 40)
    const onBreak = [...sim.agents.values()].find((a) => a.activity === 'break')
    expect(onBreak).toBeDefined()
    const id = onBreak?.id as string
    sim.sync(roster({ [id]: 'WORKING' }))
    run(sim, 30)
    expect(sim.agents.get(id)?.pose).toBe('type')
  })

  it('walks the asker to the other desk, has them talk, and walks it back', () => {
    const sim = new OfficeSim(building, grid, seeded(4))
    const busy = { dev0: 'WORKING', fin0: 'WORKING' }
    sim.sync(roster(busy))
    expect(sim.visit('dev0', 'fin0')).toBe(true)
    let talked = false
    for (let t = 0; t < 40 && !talked; t += 0.1) {
      sim.step(0.1)
      talked = sim.agents.get('dev0')?.pose === 'talk' && sim.agents.get('fin0')?.pose === 'talk'
    }
    expect(talked).toBe(true)
    const visitor = building.desks.fin0.visitor
    expect(Math.hypot((sim.agents.get('dev0')?.x ?? 0) - visitor.x, (sim.agents.get('dev0')?.z ?? 0) - visitor.z)).toBeLessThan(0.01)
    run(sim, 40)
    expect(sim.agents.get('dev0')?.pose).toBe('type')
    expect(sim.agents.get('fin0')?.pose).toBe('type')
  })

  it('ignores unknown agents, self-visits and repeats within the cooldown', () => {
    const sim = new OfficeSim(building, grid, seeded(5))
    sim.sync(roster({ dev0: 'WORKING' }))
    expect(sim.visit('dev0', 'nobody')).toBe(false)
    expect(sim.visit('dev0', 'dev0')).toBe(false)
    expect(sim.visit('dev0', 'leg0')).toBe(true)
    run(sim, 15)
    expect(sim.agents.get('dev0')?.activity).not.toBe('visit')
    expect(sim.visit('dev0', 'leg0')).toBe(false)
    run(sim, VISIT_COOLDOWN)
    expect(sim.visit('dev0', 'leg0')).toBe(true)
  })

  it('drops agents that leave the catalogue', () => {
    const sim = new OfficeSim(building, grid, seeded(6))
    sim.sync(roster())
    sim.sync(roster().filter((a) => a.id !== 'dir0'))
    expect(sim.agents.has('dir0')).toBe(false)
  })
})
