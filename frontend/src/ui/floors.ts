import { roomOf } from '../domain/building'
import { buildingFor } from '../scene/useBuilding'
import { useOffice } from '../store/officeStore'

/** Floor shown now: the focused department's, the one picked, or null for the whole tower. */
export function currentFloor(): number | null {
  const { departments, focusId, floorView } = useOffice.getState()
  const room = focusId ? roomOf(buildingFor(departments), focusId) : undefined
  return room ? room.floor : floorView
}

/** One step up or down the tower: above the roof is the whole tower, below it the roof. */
export function stepFloor(current: number | null, floors: number, dir: 1 | -1): number | null {
  if (current === null) return dir < 0 ? floors - 1 : null
  const next = current + dir
  if (next >= floors) return null
  return Math.max(0, next)
}
