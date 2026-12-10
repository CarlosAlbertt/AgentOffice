import { Html } from '@react-three/drei'
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Vector3 } from 'three'
import type { Slot } from '../domain/layout'
import type { Persona } from '../domain/personas'
import type { Mood } from '../domain/status'
import { useOffice } from '../store/officeStore'
import { ChibiAnimator } from './chibi/animateChibi'
import { buildChibi } from './chibi/buildChibi'

export interface ChibiProps {
  departmentId: string
  name: string
  color: string
  persona: Persona
  slot: Slot
  index: number
  mood: Mood
  focused: boolean
  /** Bubble over the head: [headline, detail]. Empty headline hides it. */
  bubble: { title: string; detail?: string; color: string }
  reducedMotion: boolean
}

const POINTER_IDLE_SECONDS = 4
const head = new Vector3()

export function Chibi({ departmentId, name, color, persona, slot, index, mood, focused, bubble, reducedMotion }: ChibiProps) {
  const rig = useMemo(() => buildChibi(color, persona), [color, persona])
  const animator = useMemo(() => new ChibiAnimator(rig, persona, index, slot.yaw), [rig, persona, index, slot.yaw])
  useEffect(() => () => rig.dispose(), [rig])

  const poke = useOffice((s) => s.poke)
  const pokedAt = useOffice((s) => s.pokes[departmentId])
  const clock = useThree((s) => s.clock)
  useEffect(() => {
    if (pokedAt !== undefined) animator.poke(clock.elapsedTime)
  }, [pokedAt, animator, clock])

  // Live values read inside useFrame without re-subscribing every render.
  const live = useRef({ mood, focused, reducedMotion })
  useEffect(() => {
    live.current = { mood, focused, reducedMotion }
  }, [mood, focused, reducedMotion])
  const pointer = useRef({ x: 0, y: 0, movedAt: -99 })
  const frame = useRef(0)
  const bubbleRef = useRef<HTMLDivElement>(null)

  useFrame((state, delta) => {
    const dt = Math.min(Math.max(delta, 1 / 240), 0.05) // dt≈0 on the first frame would blow up the springs
    const t = state.clock.elapsedTime
    const p = state.pointer
    if (p.x !== pointer.current.x || p.y !== pointer.current.y) pointer.current = { x: p.x, y: p.y, movedAt: t }

    let gaze: { x: number; y: number } | null = null
    if (t - pointer.current.movedAt < POINTER_IDLE_SECONDS) {
      head.set(slot.x, 0.97, slot.z).project(state.camera)
      gaze = { x: p.x - head.x, y: p.y - head.y }
    }
    frame.current += 1
    const { mood: m, focused: f, reducedMotion: r } = live.current
    animator.update({
      dt,
      time: t,
      mood: m,
      gaze,
      // Eight canvases at 60 fps is wasteful: unfocused faces repaint on alternate frames.
      drawFace: f || frame.current % 2 === index % 2,
      reducedMotion: r,
    })
    if (bubbleRef.current) bubbleRef.current.style.opacity = animator.reacting ? '0' : '1'
  })

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return // it was a camera drag, not a click
    e.stopPropagation()
    poke(departmentId)
  }

  return (
    <group position={[slot.x, 0, slot.z]}>
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow onClick={onClick}>
        <cylinderGeometry args={[0.48, 0.53, 0.12, 64]} />
        <meshPhysicalMaterial color="#2a2c31" roughness={0.35} clearcoat={0.6} />
      </mesh>
      <mesh position={[0, 0.125, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.495, 0.01, 10, 80]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <group position-y={0.12}>
        <primitive object={rig.root} onClick={onClick} />
        <Html position={[0, -0.08, 0.62]} center zIndexRange={[20, 0]} pointerEvents="none">
          <div className={`tag${focused ? ' tag--focus' : ''}`} style={{ ['--c' as string]: color }}>
            <i />
            {name}
          </div>
        </Html>
        {bubble.title && (
          <Html position={[0, 1.42, 0]} center zIndexRange={[30, 10]} pointerEvents="none">
            <div ref={bubbleRef} className="bubble" style={{ ['--s' as string]: bubble.color }} role="status">
              <i />
              <b>{bubble.title}</b>
              {bubble.detail && <span> · {bubble.detail}</span>}
            </div>
          </Html>
        )}
      </group>
    </group>
  )
}
