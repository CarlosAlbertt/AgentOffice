import { type BufferGeometry, type Material, Matrix4, Mesh, type Object3D } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * Collapses every mesh that never moves on its own into one mesh per (joint, material, shadow).
 *
 * A mascot is built from ~80 small meshes, but only a dozen nodes are ever animated (the joints).
 * Everything rigidly attached to the same joint with the same material can be a single draw call:
 * each mesh's transform relative to its joint is baked into its vertices, then they are merged.
 * Returns the merged geometries so the caller can dispose of them; the originals are disposed here.
 */
export function bakeStatic(root: Object3D, joints: Set<Object3D>): BufferGeometry[] {
  joints.add(root)
  root.updateMatrixWorld(true)

  const buckets = new Map<string, { joint: Object3D; material: Material; castShadow: boolean; parts: Mesh[] }>()
  root.traverse((node) => {
    if (!(node instanceof Mesh) || node.children.length > 0 || Array.isArray(node.material)) return
    let joint: Object3D = node.parent ?? root
    while (!joints.has(joint) && joint.parent) joint = joint.parent
    const material = node.material as Material
    const key = `${joint.uuid}|${material.uuid}|${node.castShadow}`
    const bucket = buckets.get(key) ?? { joint, material, castShadow: node.castShadow, parts: [] }
    bucket.parts.push(node)
    buckets.set(key, bucket)
  })

  const created: BufferGeometry[] = []
  const inverseJoint = new Matrix4()
  const relative = new Matrix4()
  for (const { joint, material, castShadow, parts } of buckets.values()) {
    inverseJoint.copy(joint.matrixWorld).invert()
    const baked = parts.map((mesh) => {
      relative.multiplyMatrices(inverseJoint, mesh.matrixWorld)
      return mesh.geometry.clone().applyMatrix4(relative)
    })
    // mergeGeometries needs all-indexed or all-non-indexed input.
    const mixed = baked.some((g) => g.index) && baked.some((g) => !g.index)
    const inputs = mixed ? baked.map((g) => (g.index ? g.toNonIndexed() : g)) : baked
    const merged = inputs.length === 1 ? inputs[0] : mergeGeometries(inputs, false)
    if (!merged) continue // incompatible attributes: leave this bucket as it was
    for (const g of new Set([...baked, ...inputs])) if (g !== merged) g.dispose()
    for (const mesh of parts) {
      mesh.removeFromParent()
      mesh.geometry.dispose()
    }
    const combined = new Mesh(merged, material)
    combined.castShadow = castShadow
    combined.receiveShadow = true
    joint.add(combined)
    created.push(merged)
  }
  return created
}
