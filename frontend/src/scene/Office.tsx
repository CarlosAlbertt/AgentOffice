import { OrbitControls, PerformanceMonitor } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { CubeCamera, HalfFloatType, LightProbe, NeutralToneMapping, WebGLCubeRenderTarget } from 'three'
import { LightProbeGenerator } from 'three/examples/jsm/lights/LightProbeGenerator.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { useOffice } from '../store/officeStore'
import { AgentCrowd } from './AgentCrowd'
import { AmbientOcclusion } from './AmbientOcclusion'
import { CameraRig } from './CameraRig'
import { currentSettings, useQuality } from './quality'
import { PerfProbe } from './PerfProbe'
import { perfEnabled } from './perfFlag'
import { buildingFor, looksFor, visibleTop } from './useBuilding'
import { OfficeWorld, STUDIO_PROBE } from './world/OfficeWorld'
import { useReducedMotion } from './useReducedMotion'

/**
 * Studio lighting generated on the GPU: no HDRI download, works offline and behind proxies. It is
 * reduced to a light probe (9 spherical-harmonic numbers): the same soft ambient as an environment
 * map on matte surfaces, without the two cube-map texture reads per pixel it would cost.
 */
function StudioEnvironment() {
  const gl = useThree((s) => s.gl)
  const probe = useMemo(() => {
    const p = new LightProbe()
    p.name = STUDIO_PROBE
    return p
  }, [])
  useEffect(() => {
    const room = new RoomEnvironment()
    const target = new WebGLCubeRenderTarget(32, { type: HalfFloatType })
    new CubeCamera(0.1, 100, target).update(gl, room)
    let live = true
    LightProbeGenerator.fromCubeRenderTarget(gl, target).then((generated) => {
      if (live) probe.sh.copy(generated.sh)
      target.dispose()
    })
    room.dispose()
    return () => {
      live = false
    }
  }, [gl, probe])
  return <primitive object={probe} />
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

/** The building and everyone in it. The plan changes only when departments or agents do. */
function Company({ shadows, lampLights, reducedMotion }: { shadows: boolean; lampLights: boolean; reducedMotion: boolean }) {
  const departments = useOffice((s) => s.departments)
  const focusId = useOffice((s) => s.focusId)
  const floorView = useOffice((s) => s.floorView)
  const building = buildingFor(departments)
  const looks = looksFor(departments)
  const top = visibleTop(building, focusId, floorView)
  return (
    <>
      {/* The lamps' own light only shows close up: the whole tower is drawn without it. */}
      <OfficeWorld building={building} departments={looks} visibleTop={top} shadows={shadows} lampLights={lampLights && (focusId !== null || floorView !== null)} reducedMotion={reducedMotion} />
      <AgentCrowd building={building} visibleTop={top} solo={focusId !== null || floorView !== null} shadows={shadows} reducedMotion={reducedMotion} />
    </>
  )
}

export function Office() {
  const focus = useOffice((s) => s.focus)
  const mode = useQuality((s) => s.mode)
  const autoFactor = useQuality((s) => s.autoFactor)
  const setAutoFactor = useQuality((s) => s.setAutoFactor)
  const quality = currentSettings({ mode, autoFactor }, window.devicePixelRatio)
  const reducedMotion = useReducedMotion()
  return (
    <Canvas
      // Antialiasing can only be chosen when the WebGL context is created: a new key recreates it.
      key={quality.antialias ? 'aa' : 'no-aa'}
      className="office-canvas"
      shadows="percentage"
      dpr={quality.dpr}
      // Ask laptops with two GPUs for the dedicated one.
      gl={{ powerPreference: 'high-performance', antialias: quality.antialias, toneMapping: NeutralToneMapping }}
      camera={{ fov: 40, near: 0.1, far: 400, position: [0, 22, 60] }}
      onPointerMissed={() => focus(null)}
      aria-label="Edificio de oficinas en 3D con los agentes de cada departamento"
    >
      {/* Auto mode: nudges resolution down while frames drop and back up when there is headroom. */}
      <PerformanceMonitor factor={autoFactor} step={0.1} onChange={({ factor }) => setAutoFactor(factor)} />
      <GpuReport />
      <StudioEnvironment />
      <Company shadows={quality.shadows} lampLights={quality.lampLights} reducedMotion={reducedMotion} />
      {/* Stay in front: from behind, the cut-away tower shows its back walls. */}
      <OrbitControls makeDefault enableDamping maxPolarAngle={1.48} minAzimuthAngle={-1.0} maxAzimuthAngle={1.0} minDistance={2} maxDistance={130} />
      <CameraRig />
      {quality.ao && <AmbientOcclusion />}
      {perfEnabled() && <PerfProbe />}
    </Canvas>
  )
}
