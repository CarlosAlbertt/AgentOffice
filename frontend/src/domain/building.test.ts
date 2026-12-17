import { describe, expect, it } from 'vitest'
import { type DepartmentPlan, type Rect, BACK_Z, FRONT_PLANTER, FRONT_Z, layoutBuilding, layoutKey, levelY, roomOf } from './building'
import { BuildingNav, NavGrid, pathLength } from './nav'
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
  const floorOf = (id: string) => roomOf(building, id)?.floor

  it('stacks the departments in floors: sales by the entrance, management at the top', () => {
    expect(building.rooms.map((r) => r.departmentId).sort()).toEqual(COMPANY.map((d) => d.id).sort())
    // Ground floor, three upper floors, the roof terrace.
    expect(building.floors).toHaveLength(5)
    expect(building.floors.at(-1)?.roof).toBe(true)
    expect(floorOf('ven')).toBe(0)
    expect(floorOf('dir')).toBe(3)
    expect(floorOf('dev')).toBe(1)
    for (const room of building.rooms) {
      for (const other of building.rooms) {
        if (other !== room && other.floor === room.floor) expect(overlaps(room.bounds, other.bounds)).toBe(false)
      }
    }
  })

  it('keeps shared areas on every floor: lobby and café below, a terrace on the roof', () => {
    const kinds = (floor: number) => building.amenities.filter((a) => a.floor === floor).map((a) => a.kind)
    expect(kinds(0).sort()).toEqual(['cafe', 'lobby'])
    for (const floor of [1, 2, 3]) expect(kinds(floor).length).toBeGreaterThan(0)
    expect(kinds(4)).toEqual(['terrace'])
    for (const floor of building.floors) expect(building.spots.some((s) => s.floor === floor.level)).toBe(true)
    expect(new Set(building.spots.map((s) => s.id)).size).toBe(building.spots.length)
  })

  it('puts each live agent at a desk inside its own room, and none of the planned ones', () => {
    const live = COMPANY.flatMap((d) => d.agents.filter((a) => a.kind !== 'PLANNED'))
    expect(Object.keys(building.desks).sort()).toEqual(live.map((a) => a.id).sort())
    for (const desk of Object.values(building.desks)) {
      const room = roomOf(building, desk.departmentId)
      expect(room && inside(desk.seat, room.bounds)).toBe(true)
      expect(room && inside(desk.visitor, room.bounds)).toBe(true)
      expect(desk.seat.floor).toBe(room?.floor)
    }
    expect(building.freeDesks.filter((d) => d.departmentId === 'ven')).toHaveLength(2)
  })

  it("keeps each room's furniture corners inside the room and clear of every desk", () => {
    const full = layoutBuilding([{ id: 'a', agents: agents('a', 8) }, { id: 'b', agents: agents('b', 8) }, { id: 'c', agents: agents('c', 8) }])
    for (const room of full.rooms) {
      const corners = Object.values(room.decor)
      expect(corners.length).toBe(5)
      for (const c of corners) {
        expect(inside({ x: c.x0, z: c.z0 }, room.bounds) && inside({ x: c.x1, z: c.z1 }, room.bounds)).toBe(true)
        for (const d of Object.values(full.desks)) {
          const desk = { x0: d.x - 0.55, z0: d.z - 0.33, x1: d.x + 0.55, z1: d.z + 0.33 }
          expect(overlaps(c, desk)).toBe(false)
        }
      }
    }
    // Rooms with all eight desks taken are still fully reachable around their furniture.
    const nav = new BuildingNav(full)
    const start = full.desks.a0.seat
    for (const d of Object.values(full.desks)) {
      expect(nav.route(start, d.seat)).not.toBeNull()
      expect(nav.route(start, d.visitor)).not.toBeNull()
    }
  })

  it('grows upwards when there are more departments, never wider', () => {
    const many = Array.from({ length: 13 }, (_, i) => ({ id: `d${i}`, agents: agents(`d${i}-`, 1) }))
    const tall = layoutBuilding(many)
    expect(tall.rooms).toHaveLength(13)
    expect(tall.floors.length).toBeGreaterThan(building.floors.length)
    expect(tall.bounds).toEqual(building.bounds)
    // Small companies still get a proper tower.
    expect(layoutBuilding([]).floors).toHaveLength(4)
  })

  it('changes its key only when departments or agents change', () => {
    expect(layoutKey(COMPANY)).toBe(layoutKey(structuredClone(COMPANY)))
    expect(layoutKey(COMPANY)).not.toBe(layoutKey([...COMPANY].reverse()))
  })
})

describe('BuildingNav', () => {
  const building = layoutBuilding(COMPANY)
  const nav = new BuildingNav(building)

  it('reaches every desk and every break spot, on any floor, from a desk', () => {
    const desks = Object.values(building.desks)
    const targets = [...desks.map((d) => d.seat), ...desks.map((d) => d.visitor), ...building.spots]
    const from = building.desks.dev0.seat
    for (const target of targets) {
      const path = nav.route(from, target)
      expect(path, `to ${target.x},${target.z} on ${target.floor}`).not.toBeNull()
      expect(path?.at(-1)).toEqual({ x: target.x, z: target.z, floor: target.floor })
    }
  })

  it('changes floors once, at a lift door', () => {
    const from = building.desks.ven0.seat
    const to = building.desks.dir0.seat
    const path = nav.route(from, to) ?? []
    const changes = path.filter((p, i) => p.floor !== (i ? path[i - 1].floor : from.floor))
    expect(changes).toHaveLength(1)
    const ride = changes[0]
    expect(building.elevators.some((e) => e.door.x === ride.x && e.door.z === ride.z)).toBe(true)
    expect(ride.floor).toBe(to.floor)
  })

  it('goes through the doors instead of through walls', () => {
    // Desks in neighbouring rooms: the line between them crosses a partition.
    const a = building.desks.sis0.seat
    const b = building.desks.mkt0.seat
    expect(a.floor).toBe(b.floor)
    const path = nav.route(a, b) ?? []
    const straight = Math.hypot(b.x - a.x, b.z - a.z)
    expect(pathLength(a, path)).toBeGreaterThan(straight + 1)
    let prev: { x: number; z: number } = a
    const walls = building.floors[a.floor].walls
    for (const p of path.slice(0, -1)) {
      for (let t = 0.1; t < 1; t += 0.1) {
        const q = { x: prev.x + (p.x - prev.x) * t, z: prev.z + (p.z - prev.z) * t }
        for (const w of walls) expect(inside(q, w)).toBe(false)
      }
      prev = p
    }
  })

  it('keeps agents out of the planters along the upper floors\' fronts', () => {
    const z = FRONT_Z - FRONT_PLANTER / 2
    for (const x of [-10, 0, 10]) {
      expect(NavGrid.forFloor(building, 1).isWalkable({ x, z })).toBe(false)
      // The ground floor has a shop front instead: its edge stays walkable.
      expect(NavGrid.forFloor(building, 0).isWalkable({ x, z })).toBe(true)
    }
  })

  it('walks straight along the corridor', () => {
    const { x0, x1 } = building.bounds
    const z = (2 + FRONT_Z) / 2
    const path = nav.route({ x: x0 + 1, z, floor: 1 }, { x: x1 - 1, z, floor: 1 })
    expect(path).toEqual([{ x: x1 - 1, z, floor: 1 }])
    expect(BACK_Z).toBeLessThan(z)
  })
})

describe('OfficeSim', () => {
  const building = layoutBuilding(COMPANY)
  const nav = new BuildingNav(building)
  const roster = (status: Record<string, string> = {}) =>
    COMPANY.flatMap((d) => d.agents.map((a) => ({ id: a.id, departmentId: d.id, kind: a.kind, status: (status[a.id] ?? 'IDLE') as never })))
  const run = (sim: OfficeSim, seconds: number) => {
    for (let t = 0; t < seconds; t += 0.1) sim.step(0.1)
  }

  it('seats every live agent at its desk, on its floor, to begin with', () => {
    const sim = new OfficeSim(building, nav, seeded(1))
    sim.sync(roster())
    expect(sim.agents.size).toBe(Object.keys(building.desks).length)
    const a = sim.agents.get('dev3')
    const seat = building.desks.dev3.seat
    expect(a && { x: a.x, z: a.z, floor: a.floor, y: a.y }).toEqual({ x: seat.x, z: seat.z, floor: seat.floor, y: levelY(seat.floor) })
  })

  it('keeps busy agents at work and lets free ones take breaks', () => {
    const sim = new OfficeSim(building, nav, seeded(2))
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

  it('spreads breaks over several floors, mostly the agents own', () => {
    const sim = new OfficeSim(building, nav, seeded(7))
    sim.sync(roster())
    const floors = new Set<number>()
    let home = 0
    let total = 0
    for (let t = 0; t < 120; t += 0.1) {
      sim.step(0.1)
      if (Math.round(t * 10) % 50) continue
      for (const a of sim.agents.values()) {
        if (a.activity !== 'break' || a.path.length) continue
        floors.add(a.floor)
        total++
        if (a.floor === building.desks[a.id].floor) home++
      }
    }
    expect(floors.size).toBeGreaterThan(2)
    expect(home / total).toBeGreaterThan(0.5)
  })

  it('sends an agent on a break back to its desk when work arrives', () => {
    const sim = new OfficeSim(building, nav, seeded(3))
    sim.sync(roster())
    run(sim, 40)
    const onBreak = [...sim.agents.values()].find((a) => a.activity === 'break')
    expect(onBreak).toBeDefined()
    const id = onBreak?.id as string
    sim.sync(roster({ [id]: 'WORKING' }))
    run(sim, 40)
    expect(sim.agents.get(id)?.pose).toBe('type')
    expect(sim.agents.get(id)?.floor).toBe(building.desks[id].floor)
  })

  it('takes the lift to visit someone on another floor, talks, and goes back', () => {
    const sim = new OfficeSim(building, nav, seeded(4))
    sim.sync(roster({ dev0: 'WORKING', fin0: 'WORKING' }))
    expect(building.desks.dev0.floor).not.toBe(building.desks.fin0.floor)
    expect(sim.visit('dev0', 'fin0')).toBe(true)
    let talked = false
    let rode = false
    for (let t = 0; t < 60 && !talked; t += 0.1) {
      sim.step(0.1)
      const a = sim.agents.get('dev0')
      if (a?.inLift) rode = true
      talked = a?.pose === 'talk' && sim.agents.get('fin0')?.pose === 'talk'
    }
    expect(rode).toBe(true)
    expect(talked).toBe(true)
    const visitor = building.desks.fin0.visitor
    const dev0 = sim.agents.get('dev0')
    expect(dev0?.floor).toBe(visitor.floor)
    expect(Math.hypot((dev0?.x ?? 0) - visitor.x, (dev0?.z ?? 0) - visitor.z)).toBeLessThan(0.01)
    run(sim, 60)
    expect(sim.agents.get('dev0')?.pose).toBe('type')
    expect(sim.agents.get('dev0')?.floor).toBe(building.desks.dev0.floor)
    expect(sim.agents.get('dev0')?.y).toBe(levelY(building.desks.dev0.floor))
    expect(sim.agents.get('fin0')?.pose).toBe('type')
  })

  it('ignores unknown agents, self-visits and repeats within the cooldown', () => {
    const sim = new OfficeSim(building, nav, seeded(5))
    sim.sync(roster({ dev0: 'WORKING' }))
    expect(sim.visit('dev0', 'nobody')).toBe(false)
    expect(sim.visit('dev0', 'dev0')).toBe(false)
    expect(sim.visit('dev0', 'dev1')).toBe(true)
    run(sim, 15)
    expect(sim.agents.get('dev0')?.activity).not.toBe('visit')
    expect(sim.visit('dev0', 'dev1')).toBe(false)
    run(sim, VISIT_COOLDOWN)
    expect(sim.visit('dev0', 'dev1')).toBe(true)
  })

  it('drops agents that leave the catalogue', () => {
    const sim = new OfficeSim(building, nav, seeded(6))
    sim.sync(roster())
    sim.sync(roster().filter((a) => a.id !== 'dir0'))
    expect(sim.agents.has('dir0')).toBe(false)
  })
})
