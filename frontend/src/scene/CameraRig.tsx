import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Vector3 } from 'three'
import { arcSlots } from '../domain/layout'
import { useOffice } from '../store/officeStore'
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
 * Free orbit camera that flies to a mascot when one is focused (click, list or arrow keys) and back
 * to the overview on Escape. Grabbing the camera cancels any flight in progress.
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

  const slots = useMemo(() => arcSlots(departments.length), [departments.length])
  const index = departments.findIndex((d) => d.id === focusId)

  useEffect(() => {
    if (!controls) return
    const aspect = size.width / Math.max(1, size.height)
    let toPos: Vector3
    let toTarget: Vector3
    if (index < 0 || !slots[index]) {
      // On wide screens the side panels hide ~40% of the width, so frame the arc into the middle.
      const panels = size.width > 900
      const f = Math.max(1.4, (panels ? 3.95 : 3) / aspect)
      // Aimed a little above the mascots so the windows and the room behind them are in the picture.
      toPos = new Vector3(0, 1.25 * f, 7.4 * f)
      toTarget = new Vector3(0, 1.15, 0.6)
    } else {
      const slot = slots[index]
      const base = new Vector3(slot.x, 0.12, slot.z)
      const facing = new Vector3(Math.sin(slot.yaw), 0, Math.cos(slot.yaw))
      toPos = base.clone().addScaledVector(facing, 2.75).add(new Vector3(0.35, 0.85, 0))
      toTarget = base.clone().add(new Vector3(0, 0.74, 0))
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
  }, [index, slots, controls, camera, reducedMotion])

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
