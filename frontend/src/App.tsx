import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchActivity, fetchDepartments } from './api/client'
import { openStream } from './api/stream'
import { demoCatalog, startDemo } from './demo/demoFeed'
import { Office } from './scene/Office'
import { buildingFor } from './scene/useBuilding'
import { perfEnabled } from './scene/perfFlag'
import { isSoftwareRenderer, useQuality } from './scene/quality'
import { useOffice } from './store/officeStore'
import { ActivityFeed } from './ui/ActivityFeed'
import { DepartmentDetail } from './ui/DepartmentDetail'
import { DepartmentList } from './ui/DepartmentList'
import { FloorPicker } from './ui/FloorPicker'
import { currentFloor, stepFloor } from './ui/floors'
import { TopBar } from './ui/TopBar'

const startsInDemo = () => new URLSearchParams(window.location.search).has('demo')

/** Loads the catalogue, then follows the live stream; resyncs the snapshot after every reconnect. */
function useLiveOffice(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    const store = useOffice.getState()
    const controller = new AbortController()
    let loading: Promise<void> | null = null

    const resync = () => {
      loading ??= Promise.all([fetchDepartments(controller.signal), fetchActivity(40, controller.signal)])
        .then(([departments, activity]) => {
          store.setCatalog(departments)
          store.setActivity(activity)
          store.setError(null)
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return
          store.setError(err instanceof Error ? err.message : String(err))
        })
        .finally(() => {
          loading = null
        })
    }

    resync()
    const close = openStream({
      onAgent: store.applyAgent,
      onActivity: store.pushActivity,
      onState: store.setConnection,
      onReady: resync,
    })
    return () => {
      controller.abort()
      close()
    }
  }, [enabled])
}

function useDemo(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    const store = useOffice.getState()
    store.setCatalog(demoCatalog())
    store.setActivity([])
    store.setError(null)
    store.setConnection('demo')
    return startDemo(store, () => useOffice.getState().departments)
  }, [enabled])
}

function useKeyboardFocus() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable]')) return
      const { departments, focusId, focus, showFloor } = useOffice.getState()
      if (e.key === 'Escape') return focus(null)
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault()
        const floors = buildingFor(departments).floors.length
        return showFloor(stepFloor(currentFloor(), floors, e.key === 'ArrowUp' ? 1 : -1))
      }
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
      if (departments.length === 0) return
      const n = departments.length
      const i = departments.findIndex((d) => d.id === focusId)
      const next = i < 0 ? 0 : (i + (e.key === 'ArrowRight' ? 1 : -1) + n) % n
      focus(departments[next].id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

export default function App() {
  const [demo, setDemo] = useState(startsInDemo)
  const departments = useOffice((s) => s.departments)
  const focusId = useOffice((s) => s.focusId)
  const error = useOffice((s) => s.error)
  const software = useQuality((s) => isSoftwareRenderer(s.renderer))
  const focused = departments.find((d) => d.id === focusId)
  const wasDemo = useRef(demo)

  useLiveOffice(!demo)
  useDemo(demo)
  useKeyboardFocus()

  const toggleDemo = useCallback(() => setDemo((d) => !d), [])
  useEffect(() => {
    // Leaving the demo must not leave simulated agents on screen.
    if (wasDemo.current && !demo) useOffice.getState().setCatalog([])
    wasDemo.current = demo
  }, [demo])

  return (
    <div className="app">
      <Office />
      {perfEnabled() && <output id="perf" className="perf" />}
      <TopBar demo={demo} onToggleDemo={toggleDemo} />
      {error && !demo && (
        <div className="banner" role="alert">
          <b>No hay conexión con el backend.</b> <span className="muted">{error}</span>
          <button type="button" className="btn" onClick={() => setDemo(true)}>
            Ver demo con datos simulados
          </button>
        </div>
      )}
      {software && (
        <div className="banner banner--warn" role="alert">
          {/* One paragraph: the banner is a flex row and would split loose text into columns. */}
          <p>
            <b>Tu navegador está dibujando el 3D sin aceleración por hardware</b>, por eso va lento. Activa
            «Usar aceleración gráfica» en los ajustes del navegador y reinícialo.
          </p>
        </div>
      )}
      <FloorPicker />
      <aside className="side side--left">
        <DepartmentList />
      </aside>
      <aside className="side side--right">{focused ? <DepartmentDetail department={focused} /> : <ActivityFeed />}</aside>
    </div>
  )
}
