import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Vector3 } from 'three'
import { roomOf } from '../domain/building'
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

/**
 * Free orbit camera over the building: flies to a department's room when it is focused (click, list
 * or arrow keys) and back to the overview on Escape. Grabbing the camera cancels any flight.
 */
export function CameraRig() {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls) as unknown as OrbitLike | null
  const size = useThree((s) => s.size)
  const focusId = useOffice((s) => s.focusId)
  const departments = useOffice((s) => s.departments)
  const reducedMotion = useReducedMotion()
  const flight = useRef<Flight | null>(null)
  const first = useRef(true)

  const building = buildingFor(departments)
  const room = focusId ? roomOf(building, focusId) : undefined
  // A plain key keeps the effect from re-running on every status update.
  const roomKey = room ? `${room.bounds.x0},${room.bounds.z0}` : ''
  const width = building.bounds.x1 - building.bounds.x0

  useEffect(() => {
    if (!controls) return
    const aspect = size.width / Math.max(1, size.height)
    let toPos: Vector3
    let toTarget: Vector3
    if (!room) {
      // On wide screens the side panels hide ~40% of the width: frame the building into the middle.
      const panels = size.width > 900
      const f = Math.max(0.8, ((panels ? 1.75 : 1.2) / aspect) * (width / 35.6))
      toPos = new Vector3(0, 24 * f, 24.5 * f)
      toTarget = new Vector3(0, 0, 1.4)
    } else {
      const cx = (room.bounds.x0 + room.bounds.x1) / 2
      const cz = (room.bounds.z0 + room.bounds.z1) / 2
      const f = Math.max(1, 1.25 / aspect)
      toPos = new Vector3(cx + 0.4, 8.2 * f, cz + 8.6 * f)
      toTarget = new Vector3(cx, 0.2, cz - 0.2)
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
  }, [roomKey, width, controls, camera, reducedMotion])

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
