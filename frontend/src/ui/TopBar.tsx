import { useMemo } from 'react'
import { countSessions } from '../domain/sessions'
import { type QualityMode, effectiveLevel, useQuality } from '../scene/quality'
import { PRESET_LABEL, shownDate, useDayTime } from '../scene/world/dayTime'
import { TIME_PRESETS, type DayPhase, type TimePreset, dayPhase, madridClock, sunPosition } from '../scene/world/sun'
import { useNow } from './useNow'
import { useOffice } from '../store/officeStore'
import type { ConnectionState } from '../types'

const CONNECTION: Record<ConnectionState, [string, string]> = {
  connecting: ['Conectando…', '#6b7280'],
  live: ['En directo', '#16a34a'],
  reconnecting: ['Reconectando…', '#d97706'],
  offline: ['Sin conexión', '#dc2626'],
  demo: ['Demo · datos simulados', '#8b5cf6'],
}

const QUALITY_LABEL: Record<QualityMode, string> = { auto: 'Auto', alta: 'Alta', media: 'Media', baja: 'Baja' }

function QualitySelect() {
  const mode = useQuality((s) => s.mode)
  const autoLevel = useQuality(effectiveLevel)
  const setMode = useQuality((s) => s.setMode)
  return (
    <label className="quality">
      <span>Calidad</span>
      <select value={mode} onChange={(e) => setMode(e.target.value as QualityMode)}>
        {(Object.keys(QUALITY_LABEL) as QualityMode[]).map((m) => (
          <option key={m} value={m}>
            {m === 'auto' && mode === 'auto' ? `Auto (${QUALITY_LABEL[autoLevel].toLowerCase()})` : QUALITY_LABEL[m]}
          </option>
        ))}
      </select>
    </label>
  )
}

const PHASE: Record<DayPhase, [string, string]> = {
  amanecer: ['🌅', 'Amanecer'],
  dia: ['☀️', 'Día'],
  atardecer: ['🌇', 'Atardecer'],
  noche: ['🌙', 'Noche'],
}

/** Madrid time and day phase, plus a selector to preview other moments of the day. */
function DayClock() {
  const now = useNow(15_000)
  const preset = useDayTime((s) => s.preset)
  const fixed = useDayTime((s) => s.fixed)
  const setPreset = useDayTime((s) => s.setPreset)
  const shown = shownDate({ preset, fixed }, new Date(now))
  const [icon, phase] = PHASE[dayPhase(sunPosition(shown))]
  return (
    <label className="quality dayclock" title="Hora de Madrid: el cielo, la luz y el reloj de la oficina la siguen">
      <span aria-hidden="true">{icon}</span>
      <span className="dayclock-time">{madridClock(shown)}</span>
      <span className="sr-only">{phase}, hora de Madrid</span>
      <select value={fixed ? 'real' : preset} onChange={(e) => setPreset(e.target.value as TimePreset)} aria-label="Momento del día">
        {TIME_PRESETS.map((p) => (
          <option key={p} value={p}>
            {PRESET_LABEL[p]}
          </option>
        ))}
      </select>
    </label>
  )
}

export function TopBar({ demo, onToggleDemo }: { demo: boolean; onToggleDemo: () => void }) {
  const connection = useOffice((s) => s.connection)
  const departments = useOffice((s) => s.departments)
  const counts = useMemo(() => {
    const agents = departments.flatMap((d) => d.agents)
    return {
      working: agents.filter((a) => a.status === 'WORKING').length,
      waiting: agents.filter((a) => a.status === 'WAITING').length,
      error: agents.filter((a) => a.status === 'ERROR').length,
      sessions: countSessions(agents),
    }
  }, [departments])
  const [label, color] = CONNECTION[connection]

  return (
    <header className="topbar">
      <div className="brand">
        <span className="logo" aria-hidden="true">◆</span>
        <h1>AgentOffice</h1>
        <span className="subtitle">Centro de mando</span>
      </div>
      <dl className="counters" aria-label="Resumen de agentes">
        <div style={{ ['--s' as string]: '#2563eb' }}><dt>Trabajando</dt><dd>{counts.working}</dd></div>
        <div style={{ ['--s' as string]: '#d97706' }}><dt>Esperan tu visto bueno</dt><dd>{counts.waiting}</dd></div>
        <div style={{ ['--s' as string]: '#dc2626' }}><dt>Con error</dt><dd>{counts.error}</dd></div>
        <div style={{ ['--s' as string]: '#94a3b8' }} title="Ventanas de Claude Code abiertas">
          <dt>Sesiones</dt><dd>{counts.sessions}</dd>
        </div>
      </dl>
      <div className="topbar-actions">
        <DayClock />
        <QualitySelect />
        <span className="connection" style={{ ['--s' as string]: color }} role="status" aria-live="polite">
          <i />
          {label}
        </span>
        <button type="button" className="btn" aria-pressed={demo} onClick={onToggleDemo}>
          {demo ? 'Salir de la demo' : 'Ver demo'}
        </button>
      </div>
    </header>
  )
}
