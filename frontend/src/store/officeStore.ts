import { create } from 'zustand'
import type { Activity, Agent, ConnectionState, Department } from '../types'

const FEED_SIZE = 60

export interface OfficeState {
  departments: Department[]
  activity: Activity[]
  connection: ConnectionState
  /** Department the camera is focused on, or null for the overview. */
  focusId: string | null
  /** Floor shown on its own (the floors above hidden), or null for the whole tower. */
  floorView: number | null
  error: string | null

  setCatalog: (departments: Department[]) => void
  setActivity: (activity: Activity[]) => void
  applyAgent: (agent: Agent) => void
  pushActivity: (activity: Activity) => void
  setConnection: (state: ConnectionState) => void
  setError: (message: string | null) => void
  focus: (departmentId: string | null) => void
  showFloor: (level: number | null) => void
}

export const useOffice = create<OfficeState>((set) => ({
  departments: [],
  activity: [],
  connection: 'connecting',
  focusId: null,
  floorView: null,
  error: null,

  setCatalog: (departments) => set({ departments }),
  setActivity: (activity) => set({ activity }),
  applyAgent: (agent) => set((s) => ({ departments: upsertAgent(s.departments, agent) })),
  pushActivity: (activity) => set((s) => ({ activity: mergeActivity(s.activity, activity) })),
  setConnection: (connection) => set({ connection }),
  setError: (error) => set({ error }),
  focus: (focusId) => set({ focusId, floorView: null }),
  showFloor: (floorView) => set({ floorView, focusId: null }),
}))

/** Replaces the agent in its department (moving it if its department changed). Pure. */
export function upsertAgent(departments: Department[], agent: Agent): Department[] {
  let found = false
  const next = departments.map((d) => {
    const without = d.agents.filter((a) => a.id !== agent.id)
    if (d.id !== agent.departmentId) {
      return without.length === d.agents.length ? d : { ...d, agents: without }
    }
    found = true
    const idx = d.agents.findIndex((a) => a.id === agent.id)
    const agents = idx < 0 ? [...without, agent] : d.agents.map((a) => (a.id === agent.id ? agent : a))
    return { ...d, agents }
  })
  return found ? next : departments
}

/** Newest first, no duplicates (a resync after reconnecting can replay events), bounded. */
export function mergeActivity(feed: Activity[], incoming: Activity): Activity[] {
  if (feed.some((a) => a.id === incoming.id)) return feed
  return [incoming, ...feed].sort((a, b) => b.id - a.id).slice(0, FEED_SIZE)
}
