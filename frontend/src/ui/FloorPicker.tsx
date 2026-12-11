import { floorLabel, roomOf } from '../domain/building'
import { buildingFor } from '../scene/useBuilding'
import { useOffice } from '../store/officeStore'

export function FloorPicker() {
  const departments = useOffice((s) => s.departments)
  const focusId = useOffice((s) => s.focusId)
  const floorView = useOffice((s) => s.floorView)
  const showFloor = useOffice((s) => s.showFloor)
  const building = buildingFor(departments)
  const room = focusId ? roomOf(building, focusId) : undefined
  const current = room ? room.floor : floorView
  const levels = building.floors.map((f) => f.level).reverse()

  return (
    <nav className="floors" aria-label="Plantas">
      <button type="button" className="floor-btn" aria-pressed={current === null} onClick={() => showFloor(null)}>
        Torre
      </button>
      {levels.map((level) => {
        const names = building.rooms
          .filter((r) => r.floor === level)
          .map((r) => departments.find((d) => d.id === r.departmentId)?.name)
          .filter(Boolean)
        return (
          <button
            key={level}
            type="button"
            className="floor-btn"
            aria-pressed={current === level}
            title={names.length ? names.join(' · ') : undefined}
            onClick={() => showFloor(level)}
          >
            {floorLabel(building, level)}
          </button>
        )
      })}
    </nav>
  )
}
