import type { AgentStatus } from '../types'
import { type Building, type Point, type Seat, type Spot, levelY } from './building'
import type { BuildingNav, Waypoint } from './nav'

// What every agent does in the building, derived from real activity:
//   - busy (working, waiting for approval, failing) → at its desk;
//   - one agent asks another for something (a subagent, a skill, a connector) → it walks over to
//     the other's desk, they talk for a moment, and it walks back;
//   - free for a while → takes a break (the café, the games room, the gym, the roof terrace...),
//     usually on its own floor, then returns. Other floors are reached by lift.
// Pure and deterministic given the clock and the random source, so it is unit-tested; the scene
// only reads positions and poses each frame.

export type Pose = 'stand' | 'walk' | 'sit' | 'type' | 'wave' | 'slump' | 'talk' | 'play' | 'jog' | 'stretch' | 'recline'
export type Activity = 'desk' | 'break' | 'visit' | 'hosting'

export interface SimAgent {
  id: string
  departmentId: string
  status: AgentStatus
  x: number
  z: number
  /** Floor the agent is on (while riding a lift: the one it left). */
  floor: number
  /** Height of the feet: the floor's, or somewhere in a lift shaft. */
  y: number
  yaw: number
  pose: Pose
  /** Inside a lift: out of sight. */
  inLift: boolean
  /** Sitting down (chair, sofa, beanbag), as opposed to standing or walking. */
  seated: boolean
  activity: Activity
  /** Agent being visited, or visiting us. */
  partner: string | null
  /** Seconds walked: drives the stride animation. */
  stride: number
  /** Break spot in use. */
  spotId: string | null
  path: Waypoint[]
  goal: Seat | null
  /** Seconds left waiting at a lift door before stepping in. */
  liftWait: number
  /** On arrival: sit, and for how long the activity lasts after arriving. */
  sitOnArrival: boolean
  stayFor: number
  speed: number
  until: number
  freeSince: number
}

export interface AgentInput {
  id: string
  departmentId: string
  status: AgentStatus
  kind: string
}

export const WALK_SPEED = 1.5
export const HURRY_SPEED = 2.1
/** A free agent stays at its desk this long before wandering off. */
export const REST_DELAY: [number, number] = [6, 18]
export const BREAK_LENGTH: [number, number] = [14, 30]
export const VISIT_LENGTH = 5
/** The same agent does not walk to the same colleague again before this. */
export const VISIT_COOLDOWN = 20
/** Lift speed, metres per second, and the wait at its door before stepping in. */
export const LIFT_SPEED = 2.6
export const LIFT_WAIT = 0.9
/** Share of breaks taken on the agent's own floor; the rest go anywhere in the building. */
const HOME_BREAKS = 0.6
const TURN_RATE = 8

const BUSY: AgentStatus[] = ['WORKING', 'WAITING', 'ERROR']
const isBusy = (s: AgentStatus) => BUSY.includes(s)
const angleTo = (from: Point, to: Point) => Math.atan2(to.x - from.x, to.z - from.z)
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export class OfficeSim {
  readonly agents = new Map<string, SimAgent>()
  private readonly building: Building
  private readonly nav: BuildingNav
  private readonly random: () => number
  private readonly taken = new Map<string, string>()
  private readonly spots: Map<string, Spot>
  private readonly lastVisit = new Map<string, number>()
  private now = 0

  constructor(building: Building, nav: BuildingNav, random: () => number = Math.random) {
    this.building = building
    this.nav = nav
    this.random = random
    this.spots = new Map(building.spots.map((s) => [s.id, s]))
  }

  get time() {
    return this.now
  }

  /** Adds, updates and removes agents to match the catalogue. New agents start in their chair. */
  sync(inputs: AgentInput[]) {
    const seen = new Set<string>()
    for (const input of inputs) {
      const desk = this.building.desks[input.id]
      if (input.kind === 'PLANNED' || !desk) continue
      seen.add(input.id)
      const existing = this.agents.get(input.id)
      if (existing) {
        if (existing.status !== input.status) {
          if (isBusy(existing.status) && !isBusy(input.status)) existing.freeSince = this.now
          existing.status = input.status
          // Called back to work: drop the break (a visit in progress finishes first).
          if (isBusy(input.status) && existing.activity === 'break') this.goToDesk(existing)
        }
        continue
      }
      this.agents.set(input.id, {
        id: input.id,
        departmentId: input.departmentId,
        status: input.status,
        x: desk.seat.x,
        z: desk.seat.z,
        floor: desk.floor,
        y: levelY(desk.floor),
        yaw: desk.seat.yaw,
        pose: 'sit',
        inLift: false,
        liftWait: 0,
        seated: true,
        activity: 'desk',
        partner: null,
        stride: 0,
        spotId: null,
        path: [],
        goal: null,
        sitOnArrival: true,
        stayFor: 0,
        speed: WALK_SPEED,
        until: 0,
        // Spread the first breaks out so the whole office does not get up at once.
        freeSince: this.now - this.random() * REST_DELAY[0],
      })
    }
    for (const id of [...this.agents.keys()]) {
      if (!seen.has(id)) {
        this.release(this.agents.get(id) as SimAgent)
        this.agents.delete(id)
      }
    }
  }

  /**
   * `fromId` asked `toId` for something: it walks to the other's desk. Ignored for unknown agents,
   * for an agent already on a visit, and for repeats within the cooldown.
   */
  visit(fromId: string, toId: string): boolean {
    const from = this.agents.get(fromId)
    const to = this.agents.get(toId)
    if (!from || !to || from === to || from.activity === 'visit') return false
    const key = `${fromId}>${toId}`
    const last = this.lastVisit.get(key)
    if (last !== undefined && this.now - last < VISIT_COOLDOWN) return false
    this.lastVisit.set(key, this.now)
    if (to.activity === 'hosting' && to.partner && to.partner !== fromId) return false
    this.release(from)
    from.activity = 'visit'
    from.partner = toId
    // Meet the host at its desk: the host is called back from a break if it was on one.
    const desk = this.building.desks[toId]
    this.walkTo(from, desk.visitor, false, VISIT_LENGTH, HURRY_SPEED)
    if (to.activity === 'break') this.goToDesk(to)
    to.partner = fromId
    if (to.activity === 'desk') to.activity = 'hosting'
    return true
  }

  step(dt: number) {
    this.now += dt
    for (const agent of this.agents.values()) this.think(agent)
    for (const agent of this.agents.values()) this.move(agent, dt)
  }

  private think(a: SimAgent) {
    const moving = a.path.length > 0
    switch (a.activity) {
      case 'visit':
        if (!moving && this.now >= a.until) {
          const host = a.partner ? this.agents.get(a.partner) : undefined
          if (host && host.partner === a.id) {
            host.partner = null
            if (host.activity === 'hosting') host.activity = 'desk'
          }
          a.partner = null
          this.goToDesk(a)
        }
        break
      case 'break':
        if (!moving && this.now >= a.until) {
          // Another spot now and then; otherwise back to work.
          if (this.random() < 0.35 && this.takeBreak(a)) break
          this.goToDesk(a)
        }
        break
      case 'hosting':
        if (!a.partner || !this.agents.has(a.partner)) {
          a.partner = null
          a.activity = 'desk'
        }
        break
      case 'desk':
        if (!moving && !isBusy(a.status) && this.atDesk(a)) {
          const wait = REST_DELAY[0] + ((hash(a.id) % 1000) / 1000) * (REST_DELAY[1] - REST_DELAY[0])
          if (this.now - a.freeSince >= wait) {
            a.freeSince = this.now // try again later if every spot is taken
            this.takeBreak(a)
          }
        }
        break
    }
    if (!moving) a.pose = this.restingPose(a)
  }

  private restingPose(a: SimAgent): Pose {
    if (a.activity === 'visit') return 'talk'
    if (a.activity === 'break') {
      const spot = this.spot(a.spotId)
      switch (spot?.kind) {
        case 'arcade':
        case 'pingpong':
          return 'play'
        case 'treadmill':
          return 'jog'
        case 'mat':
          return 'stretch'
        case 'deckchair':
          return 'recline'
        case 'cooler':
        case 'counter':
        case 'meeting':
          return 'talk'
        case 'bistro':
          return hash(a.id) % 2 ? 'talk' : 'sit'
        default:
          return spot?.sit ? 'sit' : 'stand'
      }
    }
    if (!this.atDesk(a)) return 'stand'
    if (a.activity === 'hosting' && a.partner && this.partnerArrived(a)) return 'talk'
    switch (a.status) {
      case 'WORKING':
        return 'type'
      case 'WAITING':
        return 'wave'
      case 'ERROR':
        return 'slump'
      default:
        return 'sit'
    }
  }

  private partnerArrived(a: SimAgent): boolean {
    const p = a.partner ? this.agents.get(a.partner) : undefined
    return !!p && p.activity === 'visit' && p.path.length === 0
  }

  private atDesk(a: SimAgent): boolean {
    const seat = this.building.desks[a.id]?.seat
    return !!seat && a.floor === seat.floor && a.path.length === 0 && Math.hypot(a.x - seat.x, a.z - seat.z) < 0.05
  }

  private spot(id: string | null): Spot | undefined {
    return id ? this.spots.get(id) : undefined
  }

  private takeBreak(a: SimAgent): boolean {
    const free = this.building.spots.filter((s) => !this.taken.has(s.id) || this.taken.get(s.id) === a.id)
    const others = free.filter((s) => s.id !== a.spotId)
    const choices = others.length ? others : free
    if (!choices.length) return false
    // Mostly somewhere on the agent's own floor; now and then a trip to the café or the roof.
    const home = this.building.desks[a.id]?.floor ?? a.floor
    const nearby = choices.filter((s) => s.floor === home)
    const pool = nearby.length && this.random() < HOME_BREAKS ? nearby : choices
    const spot = pool[Math.floor(this.random() * pool.length)]
    this.release(a)
    this.taken.set(spot.id, a.id)
    a.spotId = spot.id
    a.activity = 'break'
    const length = BREAK_LENGTH[0] + this.random() * (BREAK_LENGTH[1] - BREAK_LENGTH[0])
    this.walkTo(a, spot, spot.sit, length, WALK_SPEED)
    return true
  }

  private goToDesk(a: SimAgent) {
    this.release(a)
    a.activity = 'desk'
    this.walkTo(a, this.building.desks[a.id].seat, true, 0, isBusy(a.status) ? HURRY_SPEED : WALK_SPEED)
  }

  private release(a: SimAgent) {
    if (a.spotId && this.taken.get(a.spotId) === a.id) this.taken.delete(a.spotId)
    a.spotId = null
  }

  private walkTo(a: SimAgent, seat: Seat, sit: boolean, stay: number, speed: number) {
    // Already riding a lift: finish the ride, then go on from that floor.
    const riding = a.inLift ? a.path.find((p) => p.floor !== a.floor) : undefined
    const from = riding ?? a
    const route = this.nav.route(from, seat) ?? [{ x: seat.x, z: seat.z, floor: seat.floor }]
    a.path = riding ? [riding, ...route] : route
    if (!riding) a.liftWait = 0
    a.goal = seat
    a.sitOnArrival = sit
    a.stayFor = stay
    a.until = Infinity
    a.speed = speed
    a.pose = 'walk'
    a.seated = false
  }

  private move(a: SimAgent, dt: number) {
    if (a.path.length === 0) {
      if (a.goal) a.yaw = turn(a.yaw, a.goal.yaw, dt)
      return
    }
    if (a.path[0].floor !== a.floor) {
      this.ride(a, a.path[0], dt)
      return
    }
    let budget = a.speed * dt
    while (budget > 0 && a.path.length && a.path[0].floor === a.floor) {
      const next = a.path[0]
      const d = Math.hypot(next.x - a.x, next.z - a.z)
      if (d > 1e-4) a.yaw = turn(a.yaw, angleTo(a, next), dt)
      if (d <= budget) {
        a.x = next.x
        a.z = next.z
        budget -= d
        a.stride += d
        a.path.shift()
      } else {
        a.x += ((next.x - a.x) / d) * budget
        a.z += ((next.z - a.z) / d) * budget
        a.stride += budget
        budget = 0
      }
    }
    if (a.path.length === 0) this.arrive(a)
    else a.pose = 'walk'
  }

  private arrive(a: SimAgent) {
    a.until = this.now + a.stayFor
    a.seated = a.sitOnArrival
    a.pose = a.sitOnArrival ? 'sit' : 'stand'
  }

  /** At a lift door: wait a moment facing it, ride out of sight, step out on the other floor. */
  private ride(a: SimAgent, stop: Waypoint, dt: number) {
    if (!a.inLift) {
      if (a.liftWait <= 0) a.liftWait = LIFT_WAIT
      a.pose = 'stand'
      a.yaw = turn(a.yaw, Math.PI, dt)
      a.liftWait -= dt
      if (a.liftWait > 0) return
      a.liftWait = 0
      a.inLift = true
    }
    const target = levelY(stop.floor)
    const step = LIFT_SPEED * dt
    if (Math.abs(target - a.y) > step) {
      a.y += Math.sign(target - a.y) * step
      return
    }
    a.y = target
    a.floor = stop.floor
    a.inLift = false
    a.x = stop.x
    a.z = stop.z
    a.yaw = 0
    a.path.shift()
    if (a.path.length === 0) this.arrive(a)
  }
}

function turn(from: number, to: number, dt: number): number {
  const diff = wrap(to - from)
  const k = Math.min(1, TURN_RATE * dt)
  return wrap(from + diff * k)
}

/** Small stable hash: per-agent variety without a random source. */
export function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Seeded random source for tests and for a demo that looks the same on every load. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
