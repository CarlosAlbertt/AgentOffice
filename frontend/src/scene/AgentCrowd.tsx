import { Html } from '@react-three/drei'
import { type ThreeEvent, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import type { Building } from '../domain/building'
import { countBusySessions } from '../domain/sessions'
import { STATUS_COLOR, STATUS_LABEL } from '../domain/status'
import { useOffice } from '../store/officeStore'
import type { Agent } from '../types'
import { Crowd, type Visit } from './crowd/Crowd'

interface Props {
  building: Building
  /** Agents above this floor are hidden with it. */
  visibleTop: number
  /** One floor is looked at on its own: only its agents get labels. */
  solo: boolean
  shadows: boolean
  reducedMotion: boolean
}

const ATTENTION = new Set(['WAITING', 'ERROR'])
const BUSY = new Set(['WORKING', 'WAITING', 'ERROR'])

/**
 * Every agent of the catalogue as a small character walking the building. Positions come from the
 * simulation in Crowd; React mounts the instanced meshes once and the few labels that matter.
 */
export function AgentCrowd({ building, visibleTop, solo, shadows, reducedMotion }: Props) {
  const crowd = useMemo(() => new Crowd(building), [building])
  useEffect(() => () => crowd.dispose(), [crowd])
  useEffect(() => crowd.setVisibleTop(visibleTop, solo), [crowd, visibleTop, solo])

  const departments = useOffice((s) => s.departments)
  const focus = useOffice((s) => s.focus)
  useEffect(() => crowd.sync(departments), [crowd, departments])
  useEffect(() => {
    crowd.onActivity(useOffice.getState().activity)
    return useOffice.subscribe((s, prev) => {
      if (s.activity !== prev.activity) crowd.onActivity(s.activity)
    })
  }, [crowd])

  useFrame((_, delta) => crowd.frame(delta, reducedMotion))

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return // a camera drag, not a click
    const id = crowd.agentAt(e.instanceId)
    const agent = id && departments.flatMap((d) => d.agents).find((a) => a.id === id)
    if (!agent) return
    e.stopPropagation()
    focus(agent.departmentId)
  }

  return (
    <>
      {crowd.meshes.map((mesh) => (
        <primitive
          key={mesh.uuid}
          object={mesh}
          castShadow={shadows && crowd.shadowParts.has(mesh)}
          onClick={mesh.name === 'agents-helmet' || mesh.name === 'agents-torso' ? onClick : undefined}
        />
      ))}
      <primitive object={crowd.packetMesh} />
      <AgentLabels crowd={crowd} />
    </>
  )
}

function AgentLabels({ crowd }: { crowd: Crowd }) {
  const departments = useOffice((s) => s.departments)
  const focusId = useOffice((s) => s.focusId)
  const visits = useSyncExternalStore(crowd.subscribe, crowd.getVisits)
  const hidden = useSyncExternalStore(crowd.subscribe, crowd.getHidden)

  const byId = new Map(departments.flatMap((d) => d.agents.map((a) => [a.id, a] as const)))
  const visiting = new Map(visits.map((v: Visit) => [v.from, v.to]))
  const shown = departments.flatMap((d) =>
    d.agents.filter((a) => a.kind !== 'PLANNED' && !hidden.has(a.id) && (d.id === focusId || ATTENTION.has(a.status) || visiting.has(a.id))),
  )

  return shown.map((a) => {
    const focused = a.departmentId === focusId
    const to = visiting.get(a.id)
    return (
      <group key={a.id} ref={crowd.anchorRef(a.id)}>
        <Html center zIndexRange={[30, 10]} pointerEvents="none">
          {to ? (
            <div className="bubble bubble--visit" style={{ ['--s' as string]: '#0f766e' }} role="status">
              <i />
              <b>{a.name}</b>
              <span> → {byId.get(to)?.name ?? to}</span>
            </div>
          ) : BUSY.has(a.status) ? (
            <Bubble agent={a} detail={focused} />
          ) : (
            <div className="tag tag--agent">{a.name}</div>
          )}
        </Html>
      </group>
    )
  })
}

function Bubble({ agent, detail }: { agent: Agent; detail: boolean }) {
  const windows = countBusySessions([agent])
  const label = windows > 1 ? `${STATUS_LABEL[agent.status]} ×${windows}` : STATUS_LABEL[agent.status]
  return (
    <div className="bubble" style={{ ['--s' as string]: STATUS_COLOR[agent.status] }} role="status">
      <i />
      <b>{agent.name}</b>
      <span> · {detail && agent.currentTask ? agent.currentTask : label}</span>
    </div>
  )
}
