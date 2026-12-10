import { personaFor } from '../domain/personas'
import { sessionLabel, sessionsOf } from '../domain/sessions'
import { departmentStatus, timeAgo } from '../domain/status'
import { useOffice } from '../store/officeStore'
import { useNow } from './useNow'
import type { Department } from '../types'
import { MascotChip } from './MascotChip'
import { StatusDot } from './StatusDot'

const KIND: Record<string, string> = { SUBAGENT: 'Subagente', SKILL: 'Skill', MCP: 'Conector', PLANNED: 'Por construir' }

export function DepartmentDetail({ department }: { department: Department }) {
  const focus = useOffice((s) => s.focus)
  const now = useNow()
  const persona = personaFor(department.id)
  const status = departmentStatus(department.agents)
  const agents = [...department.agents].sort((a, b) => Number(a.kind === 'PLANNED') - Number(b.kind === 'PLANNED'))

  return (
    <section className="panel detail" style={{ ['--c' as string]: department.color }} aria-labelledby="detail-title">
      <header className="detail-head">
        <MascotChip color={department.color} eye={persona.eye} size={48} />
        <div>
          <h2 id="detail-title">{department.mascot}</h2>
          <p className="muted">{department.name}</p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => focus(null)} aria-label="Volver a la vista general">
          ✕
        </button>
      </header>
      <p className="detail-status">
        <StatusDot status={status} withLabel />
      </p>
      <blockquote>«{persona.phrase}»</blockquote>
      <p className="muted small">{persona.trait}</p>
      <h3>Agentes</h3>
      <ul className="agents">
        {agents.map((a) => {
          const sessions = sessionsOf(a)
          return (
            <li key={a.id} className={a.kind === 'PLANNED' ? 'planned' : undefined}>
              <StatusDot status={a.status} />
              <div>
                <b>{a.name}</b> <small className="muted">{KIND[a.kind] ?? a.kind}</small>
                {sessions.length > 1 ? (
                  // Several Claude Code windows: one line per window, most urgent first.
                  <ul className="sessions" aria-label={`Sesiones de ${a.name}`}>
                    {sessions.map((s) => (
                      <li key={s.key}>
                        <StatusDot status={s.status} />
                        <span className="project">{sessionLabel(s)}</span> {s.currentTask ?? ''}{' '}
                        <small className="muted">· {timeAgo(s.statusChangedAt, now)}</small>
                      </li>
                    ))}
                  </ul>
                ) : (
                  a.currentTask &&
                  a.kind !== 'PLANNED' && (
                    <p className="task">
                      {sessions[0] && <span className="project">{sessionLabel(sessions[0])}</span>} {a.currentTask}{' '}
                      <small className="muted">· {timeAgo(a.statusChangedAt, now)}</small>
                    </p>
                  )
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
