import { OrbitControls, PerformanceMonitor } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { PMREMGenerator } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { arcSlots } from '../domain/layout'
import { personaFor } from '../domain/personas'
import { countBusySessions } from '../domain/sessions'
import { STATUS_COLOR, STATUS_LABEL, departmentStatus, leadAgent, moodOf } from '../domain/status'
import { useOffice } from '../store/officeStore'
import { CameraRig } from './CameraRig'
import { currentSettings, useQuality } from './quality'
import { PerfProbe } from './PerfProbe'
import { perfEnabled } from './perfFlag'
import { Chibi } from './Chibi'
import { useReducedMotion } from './useReducedMotion'

const BACKGROUND = '#15161b'

/** Studio lighting generated on the GPU: no HDRI download, works offline and behind proxies. */
function StudioEnvironment() {
  const gl = useThree((s) => s.gl)
  const env = useMemo(() => {
    const pmrem = new PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const texture = pmrem.fromScene(room, 0.04).texture
    room.dispose()
    pmrem.dispose()
    return texture
  }, [gl])
  useEffect(() => () => env.dispose(), [env])
  return <primitive object={env} attach="environment" />
}

/** Records which GPU the browser renders with: a CPU fallback explains any slowness. */
function GpuReport() {
  const gl = useThree((s) => s.gl)
  const setRenderer = useQuality((s) => s.setRenderer)
  useEffect(() => {
    const ctx = gl.getContext()
    const ext = ctx.getExtension('WEBGL_debug_renderer_info')
    setRenderer(String(ctx.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : ctx.RENDERER)))
  }, [gl, setRenderer])
  return null
}

function Mascots() {
  const departments = useOffice((s) => s.departments)
  const focusId = useOffice((s) => s.focusId)
  const reducedMotion = useReducedMotion()
  const slots = useMemo(() => arcSlots(departments.length), [departments.length])

  return departments.map((d, i) => {
    const status = departmentStatus(d.agents)
    const persona = personaFor(d.id)
    const focused = focusId === d.id
    const lead = leadAgent(d.agents)
    const busy = status === 'WORKING' || status === 'WAITING' || status === 'ERROR'
    // Busy in several Claude Code windows at once: say so, e.g. "Trabajando ×2".
    const windows = countBusySessions(d.agents)
    const bubble = busy
      ? { title: windows > 1 ? `${STATUS_LABEL[status]} ×${windows}` : STATUS_LABEL[status], detail: focused ? (lead?.currentTask ?? undefined) : undefined, color: STATUS_COLOR[status] }
      : focused
        ? { title: persona.phrase, color: d.color }
        : { title: '', color: d.color }
    return (
      <Chibi
        key={d.id}
        departmentId={d.id}
        name={d.mascot}
        color={d.color}
        persona={persona}
        slot={slots[i]}
        index={i}
        mood={moodOf(status)}
        focused={focused}
        bubble={bubble}
        reducedMotion={reducedMotion}
      />
    )
  })
}

export function Office() {
  const focus = useOffice((s) => s.focus)
  const mode = useQuality((s) => s.mode)
  const autoFactor = useQuality((s) => s.autoFactor)
  const setAutoFactor = useQuality((s) => s.setAutoFactor)
  const quality = currentSettings({ mode, autoFactor }, window.devicePixelRatio)
  return (
    <Canvas
      // Antialiasing can only be chosen when the WebGL context is created: a new key recreates it.
      key={quality.antialias ? 'aa' : 'no-aa'}
      className="office-canvas"
      shadows="percentage"
      dpr={quality.dpr}
      // Ask laptops with two GPUs for the dedicated one.
      gl={{ powerPreference: 'high-performance', antialias: quality.antialias }}
      camera={{ fov: 34, near: 0.05, far: 200, position: [0, 4.5, 14] }}
      onPointerMissed={() => focus(null)}
      aria-label="Oficina 3D con las mascotas de cada departamento"
    >
      {/* Auto mode: nudges resolution down while frames drop and back up when there is headroom. */}
      <PerformanceMonitor factor={autoFactor} step={0.1} onChange={({ factor }) => setAutoFactor(factor)} />
      <GpuReport />
      <color attach="background" args={[BACKGROUND]} />
      <fog attach="fog" args={[BACKGROUND, 13, 36]} />
      <StudioEnvironment />
      <directionalLight
        position={[-4, 8, 7]}
        intensity={1.5}
        castShadow={quality.shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={5}
        shadow-camera-bottom={-3}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[4, 4, -6]} intensity={0.8} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[120, 120]} />
        {/* The floor covers most pixels: Lambert still takes shadows at a fraction of PBR's cost. */}
        <meshLambertMaterial color={BACKGROUND} />
      </mesh>
      <gridHelper args={[40, 40, '#2a2d36', '#1e2027']} position-y={0.002} />
      <Mascots />
      <OrbitControls makeDefault enableDamping maxPolarAngle={1.5} minDistance={1.1} maxDistance={22} />
      <CameraRig />
      {perfEnabled() && <PerfProbe />}
    </Canvas>
  )
}
