import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { DepthTexture, FloatType, HalfFloatType, WebGLRenderTarget } from 'three'
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

/**
 * Ground-truth ambient occlusion (GTAO) on top of the normal render: corners, the floor under desks
 * and sofas, the gaps between books collect a soft shadow, which is most of what makes a miniature
 * look solid instead of flat.
 *
 * Kept lean for integrated GPUs: the scene is drawn once (MSAA, into a half-float target with a
 * depth texture) and GTAO reconstructs normals from that depth, so there is no second geometry
 * pass. The AO and its denoise run at half resolution, and OutputPass applies the tone
 * mapping and sRGB conversion the renderer would otherwise do when drawing straight to the screen.
 */
export function AmbientOcclusion({ samples = 4 }: { samples?: number }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const width = useThree((s) => s.size.width)
  const height = useThree((s) => s.size.height)
  const dpr = useThree((s) => s.viewport.dpr)

  const pipeline = useMemo(() => {
    const depth = new DepthTexture(1, 1, FloatType)
    const frame = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples, depthTexture: depth })
    const shaded = new WebGLRenderTarget(1, 1, { type: HalfFloatType })
    const ao = new GTAOPass(scene, camera, 1, 1, { depthTexture: depth })
    // World units: the office is modelled in metres, so the AO reaches just under a metre.
    ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.2, thickness: 1.6, scale: 2.0, samples: 10, screenSpaceRadius: false })
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 })
    ao.blendIntensity = 1
    const output = new OutputPass()
    output.renderToScreen = true
    return { frame, shaded, ao, output }
  }, [scene, camera, samples])

  useEffect(() => {
    const w = Math.max(1, Math.round(width * dpr))
    const h = Math.max(1, Math.round(height * dpr))
    pipeline.frame.setSize(w, h)
    pipeline.shaded.setSize(w, h)
    // AO is soft by nature: half resolution (a quarter of the pixels) is hard to tell apart.
    pipeline.ao.setSize(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)))
    pipeline.output.setSize(w, h)
  }, [pipeline, width, height, dpr])

  useEffect(
    () => () => {
      pipeline.frame.depthTexture?.dispose()
      pipeline.frame.dispose()
      pipeline.shaded.dispose()
      pipeline.ao.dispose()
      pipeline.output.dispose()
    },
    [pipeline],
  )

  // Priority 1 takes the render over from R3F while this is mounted.
  useFrame(() => {
    const { frame, shaded, ao, output } = pipeline
    gl.setRenderTarget(frame)
    gl.clear()
    gl.render(scene, camera)
    ao.render(gl, shaded, frame, 0, false)
    output.render(gl, shaded, shaded, 0, false) // renderToScreen: the write target is ignored
  }, 1)

  return null
}
