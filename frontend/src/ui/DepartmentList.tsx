import { personaFor } from '../domain/personas'
import { STATUS_LABEL, countBusy, departmentStatus } from '../domain/status'
import { useOffice } from '../store/officeStore'
import { MascotChip } from './MascotChip'
import { StatusDot } from './StatusDot'

export function DepartmentList() {
  const departments = useOffice((s) => s.departments)
  const focusId = useOffice((s) => s.focusId)
  const poke = useOffice((s) => s.poke)

  return (
    <nav className="panel dept-list" aria-label="Departamentos">
      <h2>Departamentos</h2>
      <ul>
        {departments.map((d) => {
          const status = departmentStatus(d.agents)
          const busy = countBusy(d.agents)
          return (
            <li key={d.id}>
              <button
                type="button"
                className="dept"
                style={{ ['--c' as string]: d.color }}
                aria-current={focusId === d.id}
                onClick={() => poke(d.id)}
              >
                <MascotChip color={d.color} eye={personaFor(d.id).eye} />
                <span className="dept-text">
                  <b>{d.mascot}</b>
                  <small>{d.name}</small>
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
      <p className="hint">Clic en una mascota para acercarte · ← → para recorrer · Esc para volver</p>
    </nav>
  )
}
