import { floorLabel, roomOf } from '../domain/building'
import { personaFor } from '../domain/personas'
import { buildingFor } from '../scene/useBuilding'
import { STATUS_LABEL, countBusy, departmentStatus } from '../domain/status'
import { useOffice } from '../store/officeStore'
import { MascotChip } from './MascotChip'
import { StatusDot } from './StatusDot'

export function DepartmentList() {
  const departments = useOffice((s) => s.departments)
  const focusId = useOffice((s) => s.focusId)
  const focus = useOffice((s) => s.focus)
  const building = buildingFor(departments)

  return (
    <nav className="panel dept-list" aria-label="Departamentos">
      <h2>Departamentos</h2>
      <ul>
        {departments.map((d) => {
          const status = departmentStatus(d.agents)
          const busy = countBusy(d.agents)
          const live = d.agents.filter((a) => a.kind !== 'PLANNED').length
          const room = roomOf(building, d.id)
          return (
            <li key={d.id}>
              <button
                type="button"
                className="dept"
                style={{ ['--c' as string]: d.color }}
                aria-current={focusId === d.id}
                onClick={() => focus(d.id)}
              >
                <MascotChip color={d.color} eye={personaFor(d.id).eye} />
                <span className="dept-text">
                  <b>{d.name}</b>
                  <small>
                    {room && <span className="floor-tag">{floorLabel(building, room.floor)}</span>}
                    {live} {live === 1 ? 'agente' : 'agentes'} · {d.mascot}
                  </small>
                </span>
                <span className="dept-state" title={STATUS_LABEL[status]}>
                  {busy > 0 && <span className="badge">{busy}</span>}
                  <StatusDot status={status} />
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="hint">Clic en un departamento o en un agente para entrar · ← → para recorrer · ↑ ↓ para cambiar de planta · Esc para volver</p>
    </nav>
  )
}
