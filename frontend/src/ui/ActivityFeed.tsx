import { useMemo } from 'react'
import { STATUS_COLOR, timeAgo } from '../domain/status'
import { useOffice } from '../store/officeStore'
import { useNow } from './useNow'

export function ActivityFeed() {
  const activity = useOffice((s) => s.activity)
  const now = useNow()
  const departments = useOffice((s) => s.departments)
  const agents = useMemo(() => {
    const byId = new Map<string, { name: string; color: string }>()
    for (const d of departments) for (const a of d.agents) byId.set(a.id, { name: a.name, color: d.color })
    return byId
  }, [departments])

  return (
    <section className="panel feed" aria-labelledby="feed-title">
      <h2 id="feed-title">Actividad</h2>
      {activity.length === 0 ? (
        <p className="muted small">Aún no hay actividad. Lanza Claude Code con los hooks configurados o abre la demo.</p>
      ) : (
        <ol aria-live="polite" aria-relevant="additions">
          {activity.slice(0, 30).map((e) => {
            const who = agents.get(e.agentId)
            const asker = e.fromAgentId ? agents.get(e.fromAgentId) : undefined
            return (
              <li key={e.id} style={{ ['--c' as string]: who?.color ?? '#6b7280', ['--s' as string]: STATUS_COLOR[e.status] }}>
                <i className="dot" />
                <div>
                  {asker && (
                    <>
                      <b style={{ ['--c' as string]: asker.color }}>{asker.name}</b> →{' '}
                    </>
                  )}
                  <b>{who?.name ?? e.agentId}</b> {e.project && <span className="project">{e.project}</span>}{' '}
                  <span>{e.summary ?? e.hookEvent}</span>
                  <small className="muted"> · {timeAgo(e.createdAt, now)}</small>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
