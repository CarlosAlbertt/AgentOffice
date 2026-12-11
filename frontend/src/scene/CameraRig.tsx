import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Vector3 } from 'three'
import { FLOOR_HEIGHT, levelY, roomOf } from '../domain/building'
import { PENTHOUSE } from './world/structure'
import { useOffice } from '../store/officeStore'
import { buildingFor } from './useBuilding'
import { useReducedMotion } from './useReducedMotion'

interface Flight {
  fromPos: Vector3
  fromTarget: Vector3
  toPos: Vector3
  toTarget: Vector3
  start: number
  duration: number
}

/** The slice of drei's OrbitControls this rig uses. */
interface OrbitLike {
  target: Vector3
  update: () => void
  addEventListener: (type: 'start', listener: () => void) => void
  removeEventListener: (type: 'start', listener: () => void) => void
}

const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2)
const HALF_FOV = (20 * Math.PI) / 180
/** The whole tower is seen from a little above, so every floor shows its inside. */
const TOWER_PITCH = (15 * Math.PI) / 180
const FLOOR_PITCH = (48 * Math.PI) / 180

/** Distance at which the building's width fits the screen (between the side panels if shown). */
function fitWidth(width: number, aspect: number, panels: boolean) {
  const hfov = Math.atan(Math.tan(HALF_FOV) * aspect)
  return (width / 2 + 3) / Math.tan(hfov) / (panels ? 0.6 : 0.95)
}

/**
 * Free orbit camera over the tower: the whole building from the front; one floor from above (the
 * floors over it hidden) when it is picked; a department's room when it is focused (click, list or
 * arrow keys). Escape goes back to the tower. Grabbing the camera cancels any flight.
 */
export function CameraRig() {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls) as unknown as OrbitLike | null
  const size = useThree((s) => s.size)
  const focusId = useOffice((s) => s.focusId)
  const floorView = useOffice((s) => s.floorView)
  const departments = useOffice((s) => s.departments)
  const reducedMotion = useReducedMotion()
  const flight = useRef<Flight | null>(null)
  const first = useRef(true)

  const building = buildingFor(departments)
  const room = focusId ? roomOf(building, focusId) : undefined
  const floors = building.floors.length
  const floor = floorView === null ? null : Math.min(floorView, floors - 1)
  // A plain key keeps the effect from re-running on every status update.
  const viewKey = room ? `room:${room.floor}:${room.bay}` : floor === null ? `tower:${floors}` : `floor:${floor}`
  const width = building.bounds.x1 - building.bounds.x0

  useEffect(() => {
    if (!controls) return
    const aspect = size.width / Math.max(1, size.height)
    // On wide screens the side panels hide ~40% of the width: frame the building into the middle.
    const panels = size.width > 900
    let toPos: Vector3
    let toTarget: Vector3
    if (room) {
      const cx = (room.bounds.x0 + room.bounds.x1) / 2
      const cz = (room.bounds.z0 + room.bounds.z1) / 2
      const y = levelY(room.floor)
      const f = Math.max(1, 1.25 / aspect)
      toPos = new Vector3(cx + 0.4, y + 8.8 * f, cz + 7.2 * f)
      toTarget = new Vector3(cx, y + 0.3, cz - 0.7)
    } else if (floor !== null) {
      // From above, so the floor's inside shows over its front: the floors over it are hidden.
      const d = fitWidth(width, aspect, panels) * 0.7
      toTarget = new Vector3(0, levelY(floor), 0.2)
      toPos = new Vector3(0, toTarget.y + d * Math.sin(FLOOR_PITCH), toTarget.z + d * Math.cos(FLOOR_PITCH))
    } else {
      const height = (floors - 1) * FLOOR_HEIGHT + PENTHOUSE + 3
      const byWidth = fitWidth(width, aspect, panels)
      const byHeight = (height / 2 + 2) / Math.tan(HALF_FOV)
      const d = Math.max(byWidth, byHeight)
      toTarget = new Vector3(0, height * 0.42, 0)
      toPos = new Vector3(0, toTarget.y + d * Math.sin(TOWER_PITCH), d * Math.cos(TOWER_PITCH))
    }
    const instant = reducedMotion || first.current
    first.current = false
    if (instant) {
      camera.position.copy(toPos)
      controls.target.copy(toTarget)
      controls.update()
      flight.current = null
      return
    }
    flight.current = {
      fromPos: camera.position.clone(),
      fromTarget: controls.target.clone(),
      toPos,
      toTarget,
      start: performance.now(),
      duration: 1000,
    }
    // Resizing should not re-fly the camera: size is read but deliberately not a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewKey, width, controls, camera, reducedMotion])

  useEffect(() => {
    if (!controls) return
    const cancel = () => {
      flight.current = null
    }
    controls.addEventListener('start', cancel)
    return () => controls.removeEventListener('start', cancel)
  }, [controls])

  useFrame(() => {
    const f = flight.current
    if (!f || !controls) return
    const k = Math.min(1, (performance.now() - f.start) / f.duration)
    const e = ease(k)
    camera.position.lerpVectors(f.fromPos, f.toPos, e)
    controls.target.lerpVectors(f.fromTarget, f.toTarget, e)
    controls.update()
    if (k >= 1) flight.current = null
  })

  return null
}
