import { type Building, layoutBuilding, layoutKey } from '../domain/building'
import type { Department } from '../types'

// The floor plan only depends on which departments and agents exist, not on their status. Status
// updates arrive many times a second, so the plan is cached by key and keeps its identity:
// components can use it as a memo dependency and rebuild only when the plan really changes.

let cachedKey = ''
let cachedBuilding: Building = layoutBuilding([])
let cachedLooksKey = ''
let cachedLooks: { id: string; name: string; color: string }[] = []

export function buildingFor(departments: Department[]): Building {
  const key = layoutKey(departments)
  if (key !== cachedKey) {
    cachedKey = key
    cachedBuilding = layoutBuilding(departments)
  }
  return cachedBuilding
}

/** Names and colours for signs and carpets, with the same caching. */
export function looksFor(departments: Department[]) {
  const key = departments.map((d) => `${d.id}:${d.name}:${d.color}`).join('|')
  if (key !== cachedLooksKey) {
    cachedLooksKey = key
    cachedLooks = departments.map((d) => ({ id: d.id, name: d.name, color: d.color }))
  }
  return cachedLooks
}
