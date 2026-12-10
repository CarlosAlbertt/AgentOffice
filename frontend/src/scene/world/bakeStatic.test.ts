import { Box3, BoxGeometry, BufferAttribute, Group, Mesh, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { bakeStatic, shadeContacts } from './bakeStatic'

function meshCount(root: Group) {
  let n = 0
  root.traverse((o) => {
    if (o instanceof Mesh) n++
  })
  return n
}

function scene() {
  const red = new MeshBasicMaterial({ color: 'red' })
  const blue = new MeshBasicMaterial({ color: 'blue' })
  const root = new Group()
  const arm = new Group() // a joint
  arm.position.set(1, 2, 0)
  arm.rotation.z = 0.5
  root.add(arm)
  const hand = new Group() // static, attached to the arm
  hand.position.set(0, -1, 0)
  hand.scale.setScalar(2)
  arm.add(hand)
  const a = new Mesh(new BoxGeometry(1, 1, 1), red)
  a.position.set(0.3, 0, 0)
  const b = new Mesh(new SphereGeometry(0.5), red)
  b.position.set(0, 0.5, 0.2)
  const c = new Mesh(new BoxGeometry(0.2, 0.2, 0.2), blue)
  hand.add(a, b, c)
  const torso = new Mesh(new BoxGeometry(1, 2, 1), red)
  root.add(torso)
  return { root, arm }
}

describe('bakeStatic', () => {
  it('merges meshes per joint and material', () => {
    const { root, arm } = scene()
    expect(meshCount(root)).toBe(4)
    bakeStatic(root, new Set([arm]))
    // arm: one red + one blue; root: the torso.
    expect(meshCount(root)).toBe(3)
    expect(arm.children.filter((c) => c instanceof Mesh)).toHaveLength(2)
  })

  it('keeps every vertex where it was in world space', () => {
    const { root, arm } = scene()
    const before = new Box3().setFromObject(root, true)
    bakeStatic(root, new Set([arm]))
    const after = new Box3().setFromObject(root, true)
    expect(after.min.distanceTo(before.min)).toBeLessThan(1e-5)
    expect(after.max.distanceTo(before.max)).toBeLessThan(1e-5)
  })

  it('still follows the joint when it moves after baking', () => {
    const { root, arm } = scene()
    bakeStatic(root, new Set([arm]))
    const centre = () => new Box3().setFromObject(arm, true).getCenter(new Vector3())
    const start = centre()
    arm.position.x += 3
    root.updateMatrixWorld(true)
    expect(centre().x - start.x).toBeCloseTo(3, 5)
  })

  it('keeps shadow casting apart', () => {
    const { root, arm } = scene()
    const glass = new Mesh(new BoxGeometry(), (arm.children[0].children[0] as Mesh).material)
    glass.castShadow = false
    arm.children[0].add(glass)
    for (const m of arm.children[0].children) if (m !== glass) m.castShadow = true
    bakeStatic(root, new Set([arm]))
    const shadows = arm.children.filter((c): c is Mesh => c instanceof Mesh).map((m) => m.castShadow).sort()
    expect(shadows).toEqual([false, true, true])
  })
})

describe('shadeContacts', () => {
  it('darkens the sides of a box towards the floor and leaves its top alone', () => {
    const box = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
    const n = box.getAttribute('position').count
    box.setAttribute('color', new BufferAttribute(new Float32Array(n * 3).fill(1), 3))
    shadeContacts(box)
    const pos = box.getAttribute('position')
    const nor = box.getAttribute('normal')
    const col = box.getAttribute('color')
    for (let i = 0; i < n; i++) {
      if (nor.getY(i) > 0.6) expect(col.getX(i)).toBe(1)
      else if (pos.getY(i) === 0) expect(col.getX(i)).toBeCloseTo(0.7)
      else expect(col.getX(i)).toBe(1)
    }
  })
})
