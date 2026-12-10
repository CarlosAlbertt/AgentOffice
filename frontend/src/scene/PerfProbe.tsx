import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'

declare global {
  interface Window {
    __agentOfficePerf?: { fps: number; frameMs: number; calls: number; triangles: number; dpr: number }
  }
}

/**
 * Opt-in diagnostics (?perf): frames per second, draw calls and triangles, published every second
 * to window.__agentOfficePerf and to the #perf element. Costs nothing when the flag is absent.
 */
export function PerfProbe() {
  const get = useThree((s) => s.get)
  const acc = useRef({ frames: 0, since: 0, calls: 0, triangles: 0 })
  useEffect(() => {
    // Count every render pass of a frame (shadow maps, contact shadows...), not just the last one.
    const { info } = get().gl
    info.autoReset = false
    return () => {
      info.autoReset = true
    }
  }, [get])
  useFrame(({ gl }) => {
    const a = acc.current
    if (a.since === 0) a.since = performance.now()
    // Runs before this frame renders: the counters still hold the whole previous frame.
    a.calls = gl.info.render.calls
    a.triangles = gl.info.render.triangles
    gl.info.reset()
    a.frames += 1
    const now = performance.now()
    if (now - a.since < 1000) return
    const fps = (a.frames * 1000) / (now - a.since)
    const info = { calls: a.calls, triangles: a.triangles }
    const stats = { fps: Math.round(fps), frameMs: Math.round(1000 / fps), calls: info.calls, triangles: info.triangles, dpr: gl.getPixelRatio() }
    window.__agentOfficePerf = stats
    const el = document.getElementById('perf')
    if (el) el.textContent = `${stats.fps} fps · ${stats.calls} draw calls · ${Math.round(stats.triangles / 1000)}k tri · dpr ${stats.dpr}`
    a.frames = 0
    a.since = now
  })
  return null
}

