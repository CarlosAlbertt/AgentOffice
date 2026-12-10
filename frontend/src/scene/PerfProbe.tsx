import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { effectiveLevel, useQuality } from './quality'

export interface PerfStats {
  fps: number
  /** Main-thread time from the first frame callback to the end of rendering (JS + GL submission). */
  cpuMs: number
  calls: number
  triangles: number
  dpr: number
  quality: string
  renderer: string | null
}

declare global {
  interface Window {
    __agentOfficePerf?: PerfStats
  }
}

/**
 * Opt-in diagnostics (?perf), published every second to window.__agentOfficePerf and #perf.
 * If cpu ms is far below the frame time, the GPU is the bottleneck (pixels, shadows); if it is
 * close, the CPU is (draw calls, scripts).
 */
/** "ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)" → "Intel, Intel(R) UHD Graphics 620 Direct3D11…". */
const shortRenderer = (r: string | null) => {
  if (!r) return 'GPU desconocida'
  const plain = r.replace(/^ANGLE \(/, '').replace(/\)$/, '')
  return plain.length > 60 ? `${plain.slice(0, 59)}…` : plain
}

export function PerfProbe() {
  const get = useThree((s) => s.get)
  const acc = useRef({ frames: 0, since: 0, calls: 0, triangles: 0, start: 0, cpu: 0 })

  useEffect(() => {
    const { gl, scene } = get()
    const info = gl.info
    // Count every render pass of a frame (shadow map...), not just the last one.
    info.autoReset = false
    const previous = scene.onAfterRender
    scene.onAfterRender = (...args) => {
      previous.apply(scene, args)
      acc.current.cpu += performance.now() - acc.current.start
    }
    return () => {
      info.autoReset = true
      scene.onAfterRender = previous
    }
  }, [get])

  // Earliest callback of the frame: starts the CPU clock.
  useFrame(() => {
    acc.current.start = performance.now()
  }, -1000)

  useFrame(({ gl }) => {
    const a = acc.current
    // Runs before this frame renders: the counters still hold the whole previous frame.
    a.calls = gl.info.render.calls
    a.triangles = gl.info.render.triangles
    gl.info.reset()
    a.frames += 1
    const now = performance.now()
    if (a.since === 0) a.since = now
    if (now - a.since < 1000) return
    const fps = (a.frames * 1000) / (now - a.since)
    const stats: PerfStats = {
      fps: Math.round(fps),
      cpuMs: Math.round((a.cpu / a.frames) * 10) / 10,
      calls: a.calls,
      triangles: a.triangles,
      dpr: gl.getPixelRatio(),
      quality: `${useQuality.getState().mode}/${effectiveLevel(useQuality.getState())}`,
      renderer: useQuality.getState().renderer,
    }
    window.__agentOfficePerf = stats
    const el = document.getElementById('perf')
    if (el) {
      el.textContent = `${stats.fps} fps · cpu ${stats.cpuMs} ms/frame · ${stats.calls} draw calls · ${Math.round(stats.triangles / 1000)}k tri · dpr ${stats.dpr} · ${stats.quality} · ${shortRenderer(stats.renderer)}`
    }
    a.frames = 0
    a.cpu = 0
    a.since = now
  })
  return null
}
